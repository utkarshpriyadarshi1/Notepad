package com.notepad.app

enum class PricingTier(
    val id: String,
    val displayName: String,
    val monthlyPrice: String,
    val maxNotesLabel: String,
    val summary: String
) {
    FREEMIUM("freemium", "Freemium", "$0/mo", "25 notes", "Offline SQLite notes & markdown"),
    BASIC("basic", "Basic", "$4/mo", "250 notes", "Code formatters & custom themes"),
    PRO("pro", "Pro", "$12/mo", "Unlimited", "VCS diff, SQL runner & health metrics"),
    MAX("max", "Max", "$29/mo", "Unlimited", "Full telemetry, cloud sync & all targets")
}

data class NoteItem(
    val uuid: String,
    val title: String,
    val content: String,
    val updatedAt: String
)

data class HealthSnapshot(
    val status: String,
    val usedHeapMb: Long,
    val maxHeapMb: Long,
    val noteCount: Int,
    val dbSizeBytes: Long,
    val queryLatencyMs: Long
)
