package com.mithulcrafts.namami.notifications

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.mithulcrafts.namami.data.HabitReminderEntity
import com.mithulcrafts.namami.data.NamamiDao
import org.json.JSONObject
import java.util.Calendar

class NotificationScheduler(
    private val context: Context,
    private val dao: NamamiDao,
) {
    companion object {
        const val CHANNEL_ID = "namami_habit_reminders"
        const val CHANNEL_NAME = "Habit Reminders"
        const val EXTRA_HABIT_ID = "habit_id"
        const val EXTRA_HABIT_NAME = "habit_name"

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                    ?: return
                if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                    val channel = NotificationChannel(
                        CHANNEL_ID,
                        CHANNEL_NAME,
                        NotificationManager.IMPORTANCE_DEFAULT,
                    ).apply {
                        description = "Daily habit check-in reminders from NAMAMI"
                    }
                    manager.createNotificationChannel(channel)
                }
            }
        }
    }

    fun hasNotificationPermission(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED
    }

    suspend fun scheduleReminder(config: JSONObject): JSONObject {
        val habitId = config.optString("habitId", "").trim()
        val habitName = config.optString("habitName", "Habit").trim().ifEmpty { "Habit" }
        val enabled = config.optBoolean("enabled", true)
        val hour = config.optInt("hour", 20).coerceIn(0, 23)
        val minute = config.optInt("minute", 0).coerceIn(0, 59)

        if (habitId.isEmpty()) {
            return JSONObject()
                .put("scheduled", false)
                .put("error", "habitId is required")
        }

        ensureChannel(context)

        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        val intent = Intent(context, ReminderReceiver::class.java).apply {
            putExtra(EXTRA_HABIT_ID, habitId)
            putExtra(EXTRA_HABIT_NAME, habitName)
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            habitId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        if (!enabled) {
            alarmManager?.cancel(pendingIntent)
            dao.upsertReminder(
                HabitReminderEntity(
                    habitId = habitId,
                    habitName = habitName,
                    hour = hour,
                    minute = minute,
                    enabled = false,
                    updatedAtMs = System.currentTimeMillis(),
                ),
            )
            return JSONObject()
                .put("scheduled", false)
                .put("enabled", false)
                .put("habitId", habitId)
        }

        if (!hasNotificationPermission()) {
            return JSONObject()
                .put("scheduled", false)
                .put("permissionGranted", false)
                .put("needsPermission", true)
                .put("habitId", habitId)
        }

        val trigger = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }

        alarmManager?.setInexactRepeating(
            AlarmManager.RTC_WAKEUP,
            trigger.timeInMillis,
            AlarmManager.INTERVAL_DAY,
            pendingIntent,
        )

        dao.upsertReminder(
            HabitReminderEntity(
                habitId = habitId,
                habitName = habitName,
                hour = hour,
                minute = minute,
                enabled = true,
                updatedAtMs = System.currentTimeMillis(),
            ),
        )

        return JSONObject()
            .put("scheduled", true)
            .put("permissionGranted", true)
            .put("enabled", true)
            .put("habitId", habitId)
            .put("hour", hour)
            .put("minute", minute)
    }
}
