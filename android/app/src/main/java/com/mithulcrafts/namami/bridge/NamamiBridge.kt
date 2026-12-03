package com.mithulcrafts.namami.bridge

import android.content.Context
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.mithulcrafts.namami.MainActivity
import com.mithulcrafts.namami.data.NamamiDatabase
import com.mithulcrafts.namami.data.VerificationRecordEntity
import com.mithulcrafts.namami.data.WidgetSummaryEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/**
 * Secure asynchronous JavaScript-to-Kotlin bridge exposed as `window.__NAMAMI_NATIVE__`.
 * Validates origin and input schemas before dispatching native device operations.
 */
class NamamiBridge(
    private val context: Context,
    private val webView: WebView,
    private val database: NamamiDatabase,
    private val onCapabilities: suspend () -> JSONObject,
    private val onRequestPermission: suspend (String) -> JSONObject,
    private val onGetScreenTime: suspend (String, String?, String) -> JSONObject,
    private val onGetSteps: suspend (String) -> JSONObject,
    private val onGetSleepData: suspend (String) -> JSONObject,
    private val onScheduleReminder: suspend (JSONObject) -> JSONObject,
    private val onSyncWidget: suspend (WidgetSummaryEntity) -> JSONObject,
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val dateRegex = Regex("""^\d{4}-\d{2}-\d{2}$""")

    @JavascriptInterface
    fun invoke(callId: String, method: String, payloadJson: String?) {
        if (callId.isBlank() || method.isBlank()) return

        // Verify the WebView is currently on the trusted local application origin.
        webView.post {
            val currentUrl = webView.url ?: ""
            if (!currentUrl.startsWith("https://${MainActivity.TRUSTED_HOST}/")) {
                dispatchResult(callId, errorResponse("UNTRUSTED_ORIGIN", "Bridge calls are only allowed from the NAMAMI app origin."))
                return@post
            }

            scope.launch {
                val response = try {
                    val payload = if (payloadJson.isNullOrBlank()) JSONObject() else JSONObject(payloadJson)
                    handleMethod(method, payload)
                } catch (e: Exception) {
                    errorResponse("BRIDGE_ERROR", e.message ?: "Unexpected native bridge failure.")
                }
                dispatchResult(callId, response)
            }
        }
    }

    private suspend fun handleMethod(method: String, payload: JSONObject): JSONObject {
        return when (method) {
            "getDeviceCapabilities" -> okResponse(onCapabilities())

            "requestPermission" -> {
                val type = payload.optString("permission", "")
                if (type !in setOf("usage_stats", "health_connect", "notifications")) {
                    errorResponse("INVALID_PERMISSION", "Unsupported permission type: $type")
                } else {
                    okResponse(onRequestPermission(type))
                }
            }

            "getScreenTime" -> {
                val date = payload.optString("date", "")
                val endDate = payload.optString("endDate", "").takeIf { it.isNotBlank() }
                val cutoffTime = payload.optString("cutoffTime", "22:00").ifBlank { "22:00" }
                if (!dateRegex.matches(date) || (endDate != null && !dateRegex.matches(endDate))) {
                    errorResponse("INVALID_DATE", "Expected YYYY-MM-DD date string.")
                } else {
                    okResponse(onGetScreenTime(date, endDate, cutoffTime))
                }
            }

            "getSteps" -> {
                val date = payload.optString("date", "")
                if (!dateRegex.matches(date)) {
                    errorResponse("INVALID_DATE", "Expected YYYY-MM-DD date string.")
                } else {
                    okResponse(onGetSteps(date))
                }
            }

            "getSleepData" -> {
                val date = payload.optString("date", "")
                if (!dateRegex.matches(date)) {
                    errorResponse("INVALID_DATE", "Expected YYYY-MM-DD date string.")
                } else {
                    okResponse(onGetSleepData(date))
                }
            }

            "scheduleReminder" -> okResponse(onScheduleReminder(payload))

            "syncWidgetSummary" -> {
                val dateKey = payload.optString("dateKey", "")
                if (!dateRegex.matches(dateKey)) {
                    errorResponse("INVALID_DATE", "Expected YYYY-MM-DD dateKey.")
                } else {
                    val entity = WidgetSummaryEntity(
                        dateKey = dateKey,
                        completedCount = payload.optInt("completedCount", 0).coerceAtLeast(0),
                        totalCount = payload.optInt("totalCount", 0).coerceAtLeast(0),
                        globalStreak = payload.optInt("globalStreak", 0).coerceAtLeast(0),
                        mithuraPoints = payload.optInt("mithuraPoints", 0).coerceAtLeast(0),
                        updatedAtMs = System.currentTimeMillis(),
                    )
                    okResponse(onSyncWidget(entity))
                }
            }

            "saveVerificationRecord" -> {
                val habitId = payload.optString("habitId", "")
                val dateKey = payload.optString("dateKey", "")
                if (habitId.isBlank() || !dateRegex.matches(dateKey)) {
                    errorResponse("INVALID_RECORD", "habitId and YYYY-MM-DD dateKey are required.")
                } else {
                    val record = VerificationRecordEntity(
                        habitId = habitId,
                        dateKey = dateKey,
                        metricType = payload.optString("metricType", ""),
                        operator = payload.optString("operator", "greater_than_or_equal"),
                        targetValue = payload.optDouble("targetValue", 0.0),
                        observedValue = payload.optDouble("observedValue", 0.0),
                        passed = payload.optBoolean("passed", false),
                        evidenceJson = payload.optJSONObject("evidence")?.toString() ?: "{}",
                        verifiedAtMs = payload.optLong("verifiedAtMs", System.currentTimeMillis()),
                    )
                    database.dao().upsertVerificationRecord(record)
                    okResponse(JSONObject().put("saved", true))
                }
            }

            "getVerificationRecords" -> {
                val dateKey = payload.optString("dateKey", "")
                if (!dateRegex.matches(dateKey)) {
                    errorResponse("INVALID_DATE", "Expected YYYY-MM-DD date string.")
                } else {
                    val rows = database.dao().getVerificationRecordsForDate(dateKey)
                    val arr = JSONArray()
                    rows.forEach { row ->
                        arr.put(
                            JSONObject()
                                .put("habitId", row.habitId)
                                .put("dateKey", row.dateKey)
                                .put("metricType", row.metricType)
                                .put("operator", row.operator)
                                .put("targetValue", row.targetValue)
                                .put("observedValue", row.observedValue)
                                .put("passed", row.passed)
                                .put("verifiedAtMs", row.verifiedAtMs),
                        )
                    }
                    okResponse(JSONObject().put("records", arr))
                }
            }

            else -> errorResponse("UNKNOWN_METHOD", "Unknown bridge method: $method")
        }
    }

    private fun dispatchResult(callId: String, response: JSONObject) {
        val safeCallId = JSONObject.quote(callId)
        val safeJson = JSONObject.quote(response.toString())
        webView.post {
            webView.evaluateJavascript(
                "window.__NAMAMI_RESOLVE__ && window.__NAMAMI_RESOLVE__($safeCallId, $safeJson);",
                null,
            )
        }
    }

    private fun okResponse(data: JSONObject): JSONObject =
        JSONObject().put("ok", true).put("data", data)

    private fun errorResponse(code: String, message: String): JSONObject =
        JSONObject()
            .put("ok", false)
            .put("error", JSONObject().put("code", code).put("message", message))

    fun destroy() {
        scope.cancel()
    }
}
