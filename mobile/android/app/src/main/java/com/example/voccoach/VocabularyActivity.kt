package com.example.voccoach

import android.os.Bundle
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.ListView
import androidx.appcompat.app.AppCompatActivity

class VocabularyActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_vocabulary)

        val listView = findViewById<ListView>(R.id.wordList)
        val items = WordBank.words.map { "${it.english} — ${it.translation}" }

        listView.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_list_item_1,
            items
        )

        findViewById<Button>(R.id.backButton).setOnClickListener {
            finish()
        }
    }
}
