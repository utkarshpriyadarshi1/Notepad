package com.notepad.app

import android.os.Bundle
import android.view.View
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private lateinit var dbHelper: NotesDatabaseHelper
    private lateinit var welcomeCard: LinearLayout
    private lateinit var editorPanel: LinearLayout
    private lateinit var notesListView: ListView
    private lateinit var titleInput: EditText
    private lateinit var contentInput: EditText
    private lateinit var tierBadge: TextView
    private lateinit var healthBadge: TextView

    private var notes: List<NoteItem> = emptyList()
    private var activeNoteUuid: String? = null
    private var activeTier: PricingTier = PricingTier.FREEMIUM

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        dbHelper = NotesDatabaseHelper(this)
        val prefs = getSharedPreferences("notepad_prefs", MODE_PRIVATE)
        val savedTierId = prefs.getString("active_tier", PricingTier.FREEMIUM.id)
        activeTier = PricingTier.entries.firstOrNull { it.id == savedTierId } ?: PricingTier.FREEMIUM

        welcomeCard = findViewById(R.id.welcomeCard)
        editorPanel = findViewById(R.id.editorPanel)
        notesListView = findViewById(R.id.notesListView)
        titleInput = findViewById(R.id.noteTitleInput)
        contentInput = findViewById(R.id.noteContentInput)
        tierBadge = findViewById(R.id.tierBadge)
        healthBadge = findViewById(R.id.healthBadge)

        findViewById<Button>(R.id.btnNewNote).setOnClickListener { createNewNote() }
        findViewById<Button>(R.id.btnWelcomeNewNote).setOnClickListener { createNewNote() }
        findViewById<Button>(R.id.btnSaveNote).setOnClickListener { saveCurrentNote() }
        findViewById<Button>(R.id.btnWelcomeHome).setOnClickListener { showWelcomeScreen() }
        tierBadge.setOnClickListener { showPricingTiersDialog() }
        healthBadge.setOnClickListener { showHealthDashboardDialog() }

        notesListView.setOnItemClickListener { _, _, position, _ ->
            openNote(notes[position])
        }

        refreshTierAndHealthBadges()
        reloadNotes()
        showWelcomeScreen()
    }

    private fun reloadNotes() {
        notes = dbHelper.getAllNotes()
        val adapter = ArrayAdapter(
            this,
            android.R.layout.simple_list_item_1,
            notes.map { it.title }
        )
        notesListView.adapter = adapter
    }

    private fun showWelcomeScreen() {
        activeNoteUuid = null
        welcomeCard.visibility = View.VISIBLE
        editorPanel.visibility = View.GONE
    }

    private fun openNote(note: NoteItem) {
        activeNoteUuid = note.uuid
        titleInput.setText(note.title)
        contentInput.setText(note.content)
        welcomeCard.visibility = View.GONE
        editorPanel.visibility = View.VISIBLE
    }

    private fun createNewNote() {
        val uuid = "note_${UUID.randomUUID().toString().take(8)}"
        val title = "Note_${notes.size + 1}.md"
        dbHelper.upsertNote(uuid, title, "# $title\n\n")
        reloadNotes()
        notes.firstOrNull { it.uuid == uuid }?.let { openNote(it) }
        refreshTierAndHealthBadges()
    }

    private fun saveCurrentNote() {
        val uuid = activeNoteUuid ?: return
        val title = titleInput.text.toString().trim().ifEmpty { "Untitled.md" }
        val content = contentInput.text.toString()
        dbHelper.upsertNote(uuid, title, content)
        reloadNotes()
        refreshTierAndHealthBadges()
        Toast.makeText(this, "Saved to SQLite", Toast.LENGTH_SHORT).show()
    }

    private fun refreshTierAndHealthBadges() {
        val health = dbHelper.collectHealthSnapshot()
        tierBadge.text = "Tier: ${activeTier.displayName}"
        healthBadge.text = "Health: ${health.status}"
    }

    private fun showPricingTiersDialog() {
        val labels = PricingTier.entries.map {
            "${it.displayName} (${it.monthlyPrice}) — ${it.maxNotesLabel}\n${it.summary}"
        }.toTypedArray()
        val checked = PricingTier.entries.indexOf(activeTier)

        AlertDialog.Builder(this)
            .setTitle("Pricing Tiers (Freemium / Basic / Pro / Max)")
            .setSingleChoiceItems(labels, checked) { dialog, which ->
                activeTier = PricingTier.entries[which]
                getSharedPreferences("notepad_prefs", MODE_PRIVATE)
                    .edit()
                    .putString("active_tier", activeTier.id)
                    .apply()
                refreshTierAndHealthBadges()
                dialog.dismiss()
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showHealthDashboardDialog() {
        val h = dbHelper.collectHealthSnapshot()
        val msg = """
            Status: ${h.status}
            Active Tier: ${activeTier.displayName} (${activeTier.monthlyPrice})
            JVM Heap: ${h.usedHeapMb} MB / ${h.maxHeapMb} MB
            SQLite DB Size: ${h.dbSizeBytes} bytes
            Stored Notes: ${h.noteCount}
            Query Latency: ${h.queryLatencyMs} ms
        """.trimIndent()

        AlertDialog.Builder(this)
            .setTitle("Application Health Metrics")
            .setMessage(msg)
            .setPositiveButton("OK", null)
            .show()
    }
}
