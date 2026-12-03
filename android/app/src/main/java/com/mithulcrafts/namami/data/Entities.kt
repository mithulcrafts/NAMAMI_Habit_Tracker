package com.mithulcrafts.namami.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "device_metrics", primaryKeys = ["dateKey", "metricType"])
data class DeviceMetricEntity(
    val dateKey: String,
    val metricType: String,
    val payloadJson: String,
    val updatedAtMs: Long,
)

@Entity(tableName = "verification_records", primaryKeys = ["habitId", "dateKey"])
data class VerificationRecordEntity(
    val habitId: String,
    val dateKey: String,
    val metricType: String,
    val operator: String,
    val targetValue: Double,
    val observedValue: Double,
    val passed: Boolean,
    val evidenceJson: String,
    val verifiedAtMs: Long,
)

@Entity(tableName = "habit_reminders")
data class HabitReminderEntity(
    @PrimaryKey val habitId: String,
    val habitName: String,
    val hour: Int,
    val minute: Int,
    val enabled: Boolean,
    val updatedAtMs: Long,
)

@Entity(tableName = "widget_summary")
data class WidgetSummaryEntity(
    @PrimaryKey val id: Int = 1,
    val dateKey: String,
    val completedCount: Int,
    val totalCount: Int,
    val globalStreak: Int,
    val mithuraPoints: Int,
    val updatedAtMs: Long,
)
