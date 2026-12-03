package com.mithulcrafts.namami.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface NamamiDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMetric(metric: DeviceMetricEntity)

    @Query("SELECT * FROM device_metrics WHERE dateKey = :dateKey AND metricType = :metricType LIMIT 1")
    suspend fun getMetric(dateKey: String, metricType: String): DeviceMetricEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVerificationRecord(record: VerificationRecordEntity)

    @Query("SELECT * FROM verification_records WHERE dateKey = :dateKey")
    suspend fun getVerificationRecordsForDate(dateKey: String): List<VerificationRecordEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertReminder(reminder: HabitReminderEntity)

    @Query("SELECT * FROM habit_reminders WHERE enabled = 1")
    suspend fun getEnabledReminders(): List<HabitReminderEntity>

    @Query("DELETE FROM habit_reminders WHERE habitId = :habitId")
    suspend fun deleteReminder(habitId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertWidgetSummary(summary: WidgetSummaryEntity)

    @Query("SELECT * FROM widget_summary WHERE id = 1 LIMIT 1")
    suspend fun getWidgetSummary(): WidgetSummaryEntity?
}
