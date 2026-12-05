package com.notepad.app

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.io.File

class NotesDatabaseHelper(private val context: Context) :
    SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS sticky_folders (
                folder_uuid TEXT PRIMARY KEY,
                folder_name TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS sticky_notes (
                note_uuid TEXT PRIMARY KEY,
                parent_folder_uuid TEXT,
                note_title TEXT,
                note_markdown_content TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
            """.trimIndent()
        )
        db.execSQL(
            "INSERT OR IGNORE INTO sticky_folders (folder_uuid, folder_name) VALUES ('folder_1', 'My Notebook')"
        )
        db.execSQL(
            """
            INSERT OR IGNORE INTO sticky_notes (note_uuid, parent_folder_uuid, note_title, note_markdown_content)
            VALUES ('note_1', 'folder_1', 'Welcome.md', '# Welcome to Notepad Android\n\nOffline SQLite notes on Kotlin.')
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        onCreate(db)
    }

    fun getAllNotes(): List<NoteItem> {
        val list = mutableListOf<NoteItem>()
        readableDatabase.rawQuery(
            "SELECT note_uuid, note_title, note_markdown_content, updated_at FROM sticky_notes ORDER BY updated_at DESC",
            null
        ).use { cursor ->
            while (cursor.moveToNext()) {
                list.add(
                    NoteItem(
                        uuid = cursor.getString(0),
                        title = cursor.getString(1) ?: "Untitled.md",
                        content = cursor.getString(2) ?: "",
                        updatedAt = cursor.getString(3) ?: ""
                    )
                )
            }
        }
        return list
    }

    fun upsertNote(uuid: String, title: String, content: String) {
        val values = ContentValues().apply {
            put("note_uuid", uuid)
            put("parent_folder_uuid", "folder_1")
            put("note_title", title)
            put("note_markdown_content", content)
        }
        writableDatabase.insertWithOnConflict("sticky_notes", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun deleteNote(uuid: String) {
        writableDatabase.delete("sticky_notes", "note_uuid = ?", arrayOf(uuid))
    }

    fun collectHealthSnapshot(): HealthSnapshot {
        val startNs = System.nanoTime()
        var count = 0
        readableDatabase.rawQuery("SELECT COUNT(*) FROM sticky_notes", null).use { c ->
            if (c.moveToFirst()) count = c.getInt(0)
        }
        val latencyMs = (System.nanoTime() - startNs) / 1_000_000L

        val rt = Runtime.getRuntime()
        val usedHeapMb = (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024)
        val maxHeapMb = rt.maxMemory() / (1024 * 1024)
        val dbFile: File = context.getDatabasePath(DB_NAME)
        val dbSize = if (dbFile.exists()) dbFile.length() else 0L
        val status = if (usedHeapMb > maxHeapMb * 0.9) "DEGRADED" else "HEALTHY"

        return HealthSnapshot(
            status = status,
            usedHeapMb = usedHeapMb,
            maxHeapMb = maxHeapMb,
            noteCount = count,
            dbSizeBytes = dbSize,
            queryLatencyMs = latencyMs
        )
    }

    companion object {
        const val DB_NAME = "notepad_data.db"
        const val DB_VERSION = 1
    }
}
