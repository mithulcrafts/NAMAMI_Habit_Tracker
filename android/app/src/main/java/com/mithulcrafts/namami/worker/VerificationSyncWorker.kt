package com.mithulcrafts.namami.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.mithulcrafts.namami.data.NamamiDatabase
import com.mithulcrafts.namami.tracking.HealthConnectTracker
import com.mithulcrafts.namami.tracking.ScreenTimeTracker
import com.mithulcrafts.namami.widget.NamamiWidgetProvider
import java.time.LocalDate
import java.util.concurrent.TimeUnit

class VerificationSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val dao = NamamiDatabase.getInstance(applicationContext).dao()
        val today = LocalDate.now().toString()
        val screenTime = ScreenTimeTracker(applicationContext, dao)
        val health = HealthConnectTracker(applicationContext, dao)

        if (screenTime.hasUsagePermission()) {
            screenTime.getScreenTime(today)
        }
        if (health.isAvailable() && health.hasPermissions()) {
            health.getSteps(today)
            health.getSleepData(today)
        }
        NamamiWidgetProvider.notifyDataChanged(applicationContext)
        return Result.success()
    }

    companion object {
        private const val WORK_NAME = "namami_device_metric_sync"

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<VerificationSyncWorker>(6, TimeUnit.HOURS).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request,
            )
        }
    }
}
