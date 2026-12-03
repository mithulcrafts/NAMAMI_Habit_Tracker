package com.mithulcrafts.namami

import com.mithulcrafts.namami.tracking.SleepDurationCalculator
import org.junit.Assert.assertEquals
import org.junit.Test

class SleepDurationCalculatorTest {

    @Test
    fun `returns zero for empty intervals`() {
        assertEquals(0, SleepDurationCalculator.mergedDurationMinutes(emptyList()))
    }

    @Test
    fun `merges overlapping sleep intervals without double counting`() {
        val base = 1_700_000_000_000L
        val min = 60_000L
        val intervals = listOf(
            base to (base + 300 * min),          // 5h
            (base + 240 * min) to (base + 420 * min), // overlaps 1h, extends to 7h
            (base + 480 * min) to (base + 540 * min), // separate 1h nap
        )
        assertEquals(480, SleepDurationCalculator.mergedDurationMinutes(intervals))
    }
}
