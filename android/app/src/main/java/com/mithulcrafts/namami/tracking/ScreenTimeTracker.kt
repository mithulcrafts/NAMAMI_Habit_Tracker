package com.mithulcrafts.namami.tracking

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import com.mithulcrafts.namami.data.DeviceMetricEntity
import com.mithulcrafts.namami.data.NamamiDao
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.math.max
import kotlin.math.roundToInt

class ScreenTimeTracker(
    private val context: Context,
    private val dao: NamamiDao,
) {
    fun hasUsagePermission(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName,
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName,
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun openUsageAccessSettings() {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            data = Uri.fromParts("package", context.packageName, null)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            context.startActivity(
                Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        }
    }

    suspend fun getScreenTime(dateKey: String, endDateKey: String? = null, cutoffTime: String = "22:00"): JSONObject {
        if (!hasUsagePermission()) {
            return JSONObject()
                .put("permissionGranted", false)
                .put("needsPermission", true)
                .put("date", dateKey)
                .put("cutoffTime", cutoffTime)
                .put("totalMinutes", 0)
                .put("apps", JSONArray())
        }

        val zone = ZoneId.systemDefault()
        val startDate = LocalDate.parse(dateKey)
        val endDate = if (endDateKey != null) LocalDate.parse(endDateKey) else startDate
        val parsedCutoff = try {
            LocalTime.parse(cutoffTime)
        } catch (_: Exception) {
            LocalTime.of(22, 0)
        }
        val normalizedCutoff = String.format("%02d:%02d", parsedCutoff.hour, parsedCutoff.minute)
        val startMs = startDate.atStartOfDay(zone).toInstant().toEpochMilli()
        val rawEndMs = endDate.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli() - 1
        val endMs = minOf(rawEndMs, System.currentTimeMillis())

        if (endMs <= startMs) {
            return JSONObject()
                .put("permissionGranted", true)
                .put("date", dateKey)
                .put("endDate", endDate.toString())
                .put("cutoffTime", normalizedCutoff)
                .put("totalMinutes", 0)
                .put("afterCutoffMinutes", 0)
                .put("after22Minutes", 0)
                .put("apps", JSONArray())
        }

        val usageStatsManager = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
            ?: return JSONObject()
                .put("permissionGranted", true)
                .put("available", false)
                .put("cutoffTime", normalizedCutoff)
                .put("totalMinutes", 0)
                .put("afterCutoffMinutes", 0)
                .put("after22Minutes", 0)
                .put("apps", JSONArray())

        val events = usageStatsManager.queryEvents(startMs, endMs)
        val event = UsageEvents.Event()
        val activeStarts = mutableMapOf<String, Long>()
        val durationsMs = mutableMapOf<String, Long>()
        val lateNightMs = mutableMapOf<String, Long>()
        val cutoffMs = endDate.atTime(parsedCutoff).atZone(zone).toInstant().toEpochMilli()

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val pkg = event.packageName ?: continue
            if (pkg == context.packageName) continue

            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    activeStarts[pkg] = event.timeStamp
                }
                UsageEvents.Event.ACTIVITY_PAUSED,
                UsageEvents.Event.ACTIVITY_STOPPED -> {
                    val started = activeStarts.remove(pkg) ?: continue
                    if (event.timeStamp > started) {
                        durationsMs[pkg] = (durationsMs[pkg] ?: 0L) + (event.timeStamp - started)
                        if (event.timeStamp > cutoffMs) {
                            val lateStart = max(started, cutoffMs)
                            lateNightMs[pkg] = (lateNightMs[pkg] ?: 0L) + (event.timeStamp - lateStart)
                        }
                    }
                }
            }
        }

        // Close any still-active foreground session at endMs
        for ((pkg, started) in activeStarts) {
            if (endMs > started) {
                durationsMs[pkg] = (durationsMs[pkg] ?: 0L) + (endMs - started)
                if (endMs > cutoffMs) {
                    val lateStart = max(started, cutoffMs)
                    lateNightMs[pkg] = (lateNightMs[pkg] ?: 0L) + (endMs - lateStart)
                }
            }
        }

        val pm = context.packageManager
        val appsArray = JSONArray()
        var totalMs = 0L
        var totalAfterCutoffMs = 0L

        durationsMs.entries
            .sortedByDescending { it.value }
            .forEach { (pkg, ms) ->
                val minutes = (ms / 60000.0).roundToInt()
                if (minutes <= 0) return@forEach
                totalMs += ms
                val afterCutoff = ((lateNightMs[pkg] ?: 0L) / 60000.0).roundToInt()
                totalAfterCutoffMs += (lateNightMs[pkg] ?: 0L)
                val appLabel = try {
                    val appInfo = pm.getApplicationInfo(pkg, 0)
                    pm.getApplicationLabel(appInfo).toString()
                } catch (_: Exception) {
                    pkg
                }
                appsArray.put(
                    JSONObject()
                        .put("packageName", pkg)
                        .put("appName", appLabel)
                        .put("minutes", minutes)
                        .put("afterCutoffMinutes", afterCutoff)
                        .put("after22Minutes", afterCutoff),
                )
            }

        val afterCutoffMinutes = (totalAfterCutoffMs / 60000.0).roundToInt()
        val result = JSONObject()
            .put("permissionGranted", true)
            .put("available", true)
            .put("date", dateKey)
            .put("endDate", endDate.toString())
            .put("cutoffTime", normalizedCutoff)
            .put("totalMinutes", (totalMs / 60000.0).roundToInt())
            .put("afterCutoffMinutes", afterCutoffMinutes)
            .put("after22Minutes", afterCutoffMinutes)
            .put("apps", appsArray)

        if (endDateKey == null && normalizedCutoff == "22:00") {
            dao.upsertMetric(
                DeviceMetricEntity(
                    dateKey = dateKey,
                    metricType = "screen_time",
                    payloadJson = result.toString(),
                    updatedAtMs = System.currentTimeMillis(),
                ),
            )
        }
        return result
    }
}
