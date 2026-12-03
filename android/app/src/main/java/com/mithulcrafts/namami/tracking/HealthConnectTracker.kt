package com.mithulcrafts.namami.tracking

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.mithulcrafts.namami.data.DeviceMetricEntity
import com.mithulcrafts.namami.data.NamamiDao
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.max
import kotlin.math.roundToInt

/** Pure helper to merge overlapping [startMs, endMs] intervals and return total duration in minutes. */
object SleepDurationCalculator {
    fun mergedDurationMinutes(intervals: List<Pair<Long, Long>>): Int {
        val valid = intervals
            .filter { it.second > it.first }
            .sortedBy { it.first }
        if (valid.isEmpty()) return 0

        var totalMs = 0L
        var curStart = valid[0].first
        var curEnd = valid[0].second

        for (i in 1 until valid.size) {
            val (nextStart, nextEnd) = valid[i]
            if (nextStart <= curEnd) {
                curEnd = max(curEnd, nextEnd)
            } else {
                totalMs += (curEnd - curStart)
                curStart = nextStart
                curEnd = nextEnd
            }
        }
        totalMs += (curEnd - curStart)
        return (totalMs / 60000.0).roundToInt()
    }
}

class HealthConnectTracker(
    private val context: Context,
    private val dao: NamamiDao,
) {
    val requiredPermissions = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
    )

    fun sdkStatus(): Int = HealthConnectClient.getSdkStatus(context)

    fun isAvailable(): Boolean = sdkStatus() == HealthConnectClient.SDK_AVAILABLE

    private fun clientOrNull(): HealthConnectClient? =
        if (isAvailable()) HealthConnectClient.getOrCreate(context) else null

    suspend fun hasPermissions(): Boolean {
        val client = clientOrNull() ?: return false
        return try {
            client.permissionController.getGrantedPermissions().containsAll(requiredPermissions)
        } catch (_: Exception) {
            false
        }
    }

    suspend fun getSteps(dateKey: String): JSONObject {
        if (!isAvailable()) {
            return JSONObject()
                .put("available", false)
                .put("permissionGranted", false)
                .put("hasData", false)
                .put("date", dateKey)
                .put("steps", 0)
                .put("sdkStatus", sdkStatus())
        }
        val client = clientOrNull()!!
        if (!hasPermissions()) {
            return JSONObject()
                .put("available", true)
                .put("permissionGranted", false)
                .put("needsPermission", true)
                .put("hasData", false)
                .put("date", dateKey)
                .put("steps", 0)
        }

        val zone = ZoneId.systemDefault()
        val date = LocalDate.parse(dateKey)
        val start = date.atStartOfDay(zone).toInstant()
        val end = date.plusDays(1).atStartOfDay(zone).toInstant()

        return try {
            val response = client.aggregate(
                AggregateRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(start, end),
                ),
            )
            val total = response[StepsRecord.COUNT_TOTAL]
            val steps = total?.toInt() ?: 0
            val result = JSONObject()
                .put("available", true)
                .put("permissionGranted", true)
                .put("hasData", total != null)
                .put("date", dateKey)
                .put("steps", steps)

            dao.upsertMetric(
                DeviceMetricEntity(
                    dateKey = dateKey,
                    metricType = "steps",
                    payloadJson = result.toString(),
                    updatedAtMs = System.currentTimeMillis(),
                ),
            )
            result
        } catch (e: Exception) {
            JSONObject()
                .put("available", true)
                .put("permissionGranted", true)
                .put("hasData", false)
                .put("date", dateKey)
                .put("steps", 0)
                .put("error", e.message ?: "Failed to read steps")
        }
    }

    suspend fun getSleepData(dateKey: String): JSONObject {
        if (!isAvailable()) {
            return JSONObject()
                .put("available", false)
                .put("permissionGranted", false)
                .put("hasData", false)
                .put("date", dateKey)
                .put("totalMinutes", 0)
                .put("sessionCount", 0)
                .put("sdkStatus", sdkStatus())
        }
        val client = clientOrNull()!!
        if (!hasPermissions()) {
            return JSONObject()
                .put("available", true)
                .put("permissionGranted", false)
                .put("needsPermission", true)
                .put("hasData", false)
                .put("date", dateKey)
                .put("totalMinutes", 0)
                .put("sessionCount", 0)
        }

        val zone = ZoneId.systemDefault()
        val date = LocalDate.parse(dateKey)
        // Capture overnight sleep that ended on dateKey (including sessions starting the evening prior).
        val windowStart = date.minusDays(1).atTime(18, 0).atZone(zone).toInstant()
        val dayStart = date.atStartOfDay(zone).toInstant()
        val dayEnd = date.plusDays(1).atStartOfDay(zone).toInstant()

        return try {
            val response = client.readRecords(
                ReadRecordsRequest(
                    recordType = SleepSessionRecord::class,
                    timeRangeFilter = TimeRangeFilter.between(windowStart, dayEnd),
                ),
            )
            val matching = response.records.filter { rec ->
                !rec.endTime.isBefore(dayStart) && rec.endTime.isBefore(dayEnd)
            }
            val intervals = matching.map { it.startTime.toEpochMilli() to it.endTime.toEpochMilli() }
            val totalMinutes = SleepDurationCalculator.mergedDurationMinutes(intervals)

            val result = JSONObject()
                .put("available", true)
                .put("permissionGranted", true)
                .put("hasData", matching.isNotEmpty())
                .put("date", dateKey)
                .put("totalMinutes", totalMinutes)
                .put("sessionCount", matching.size)

            dao.upsertMetric(
                DeviceMetricEntity(
                    dateKey = dateKey,
                    metricType = "sleep",
                    payloadJson = result.toString(),
                    updatedAtMs = System.currentTimeMillis(),
                ),
            )
            result
        } catch (e: Exception) {
            JSONObject()
                .put("available", true)
                .put("permissionGranted", true)
                .put("hasData", false)
                .put("date", dateKey)
                .put("totalMinutes", 0)
                .put("sessionCount", 0)
                .put("error", e.message ?: "Failed to read sleep sessions")
        }
    }
}
