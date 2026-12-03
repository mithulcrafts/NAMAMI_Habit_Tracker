package com.mithulcrafts.namami.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.mithulcrafts.namami.MainActivity
import com.mithulcrafts.namami.R
import com.mithulcrafts.namami.data.NamamiDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class NamamiWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        updateAllWidgets(context, appWidgetManager, appWidgetIds)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, NamamiWidgetProvider::class.java))
            updateAllWidgets(context, manager, ids)
        }
    }

    companion object {
        const val ACTION_REFRESH = "com.mithulcrafts.namami.widget.ACTION_REFRESH"

        fun notifyDataChanged(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, NamamiWidgetProvider::class.java))
            if (ids.isNotEmpty()) {
                updateAllWidgets(context, manager, ids)
            }
        }

        private fun updateAllWidgets(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetIds: IntArray,
        ) {
            val pendingResult = null
            CoroutineScope(Dispatchers.IO).launch {
                val summary = NamamiDatabase.getInstance(context).dao().getWidgetSummary()
                val completed = summary?.completedCount ?: 0
                val total = summary?.totalCount ?: 0
                val streak = summary?.globalStreak ?: 0
                val pct = if (total > 0) ((completed * 100) / total).coerceIn(0, 100) else 0

                val openAppIntent = Intent(context, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    putExtra(MainActivity.EXTRA_TARGET_MODE, "checkins")
                }
                val openPending = PendingIntent.getActivity(
                    context,
                    101,
                    openAppIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )

                val refreshIntent = Intent(context, NamamiWidgetProvider::class.java).apply {
                    action = ACTION_REFRESH
                }
                val refreshPending = PendingIntent.getBroadcast(
                    context,
                    102,
                    refreshIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )

                for (widgetId in appWidgetIds) {
                    val views = RemoteViews(context.packageName, R.layout.widget_namami).apply {
                        setTextViewText(R.id.widgetProgressText, "$completed / $total DONE")
                        setTextViewText(R.id.widgetSubtitleText, "${streak}d streak · $pct%")
                        setProgressBar(R.id.widgetProgressBar, 100, pct, false)
                        setOnClickPendingIntent(R.id.widgetRoot, openPending)
                        setOnClickPendingIntent(R.id.widgetRefreshButton, refreshPending)
                    }
                    appWidgetManager.updateAppWidget(widgetId, views)
                }
                pendingResult
            }
        }
    }
}
