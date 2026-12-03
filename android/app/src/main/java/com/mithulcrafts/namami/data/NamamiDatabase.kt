package com.mithulcrafts.namami.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        DeviceMetricEntity::class,
        VerificationRecordEntity::class,
        HabitReminderEntity::class,
        WidgetSummaryEntity::class,
    ],
    version = 1,
    exportSchema = false,
)
abstract class NamamiDatabase : RoomDatabase() {
    abstract fun dao(): NamamiDao

    companion object {
        @Volatile
        private var instance: NamamiDatabase? = null

        fun getInstance(context: Context): NamamiDatabase {
            return instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    NamamiDatabase::class.java,
                    "namami_native.db",
                ).build().also { instance = it }
            }
        }
    }
}
