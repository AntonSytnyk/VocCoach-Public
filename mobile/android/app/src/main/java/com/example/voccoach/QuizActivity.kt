package com.example.voccoach

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class QuizActivity : AppCompatActivity() {
    private var index = 0
    private var score = 0
    private lateinit var questions: List<Word>
    private lateinit var questionText: TextView
    private lateinit var scoreText: TextView
    private lateinit var option1: Button
    private lateinit var option2: Button
    private lateinit var option3: Button
    private lateinit var option4: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_quiz)

        questions = WordBank.words.shuffled().take(5)
        questionText = findViewById(R.id.questionText)
        scoreText = findViewById(R.id.scoreText)
        option1 = findViewById(R.id.option1)
        option2 = findViewById(R.id.option2)
        option3 = findViewById(R.id.option3)
        option4 = findViewById(R.id.option4)

        findViewById<Button>(R.id.backButton).setOnClickListener {
            finish()
        }

        showQuestion()
    }

    private fun showQuestion() {
        if (index >= questions.size) {
            questionText.text = "Quiz finished!"
            scoreText.text = "Score: $score / ${questions.size}"
            option1.isEnabled = false
            option2.isEnabled = false
            option3.isEnabled = false
            option4.isEnabled = false
            return
        }

        val word = questions[index]
        questionText.text = "Translate: ${word.english}"
        scoreText.text = "Question ${index + 1} / ${questions.size}"

        val wrong = WordBank.words
            .filter { it.translation != word.translation }
            .shuffled()
            .take(3)
            .map { it.translation }

        val options = (wrong + word.translation).shuffled()
        option1.text = options[0]
        option2.text = options[1]
        option3.text = options[2]
        option4.text = options[3]

        option1.setOnClickListener { checkAnswer(options[0], word.translation) }
        option2.setOnClickListener { checkAnswer(options[1], word.translation) }
        option3.setOnClickListener { checkAnswer(options[2], word.translation) }
        option4.setOnClickListener { checkAnswer(options[3], word.translation) }
    }

    private fun checkAnswer(selected: String, correct: String) {
        if (selected == correct) {
            score++
            Toast.makeText(this, "Correct!", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "Wrong. Answer: $correct", Toast.LENGTH_SHORT).show()
        }
        index++
        showQuestion()
    }
}
