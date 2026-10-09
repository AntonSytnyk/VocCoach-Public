package com.vocabcoach.app

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import com.vocabcoach.app.databinding.FragmentLearnBinding

class LearnFragment : Fragment() {
    private var _binding: FragmentLearnBinding? = null
    private val binding get() = _binding!!

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View {
        _binding = FragmentLearnBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val xp = 30
        val goal = 50
        val left = (goal - xp).coerceAtLeast(0)
        val lesson = 3

        binding.todayRing.ringProgress.progress = ((xp * 100f) / goal).toInt()
        binding.todayRing.ringValue.text = xp.toString()
        binding.todayRing.ringGoal.text = "/$goal XP"
        binding.todayHeadline.text = getString(R.string.today_headline, left)
        binding.todayHint.text = getString(R.string.today_streak_hint, 13)
        binding.btnLesson.text = getString(R.string.lesson_cta, lesson)
        binding.weakText.text = getString(R.string.weak_banner, 4)

        binding.btnLesson.setOnClickListener {
            Toast.makeText(requireContext(), binding.btnLesson.text, Toast.LENGTH_SHORT).show()
        }
        binding.weakBanner.setOnClickListener {
            Toast.makeText(requireContext(), R.string.rail_weak_cta, Toast.LENGTH_SHORT).show()
        }

        val path = listOf(
            PathNode(getString(R.string.path_lesson, 1), PathState.DONE, 0),
            PathNode(getString(R.string.path_lesson, 2), PathState.DONE, -28),
            PathNode(getString(R.string.path_lesson, 3), PathState.CURRENT, -42),
            PathNode(getString(R.string.path_review), PathState.LOCKED, -28),
            PathNode(getString(R.string.path_lesson, 4), PathState.LOCKED, 0),
            PathNode(getString(R.string.path_story), PathState.LOCKED, 28),
            PathNode(getString(R.string.path_check), PathState.LOCKED, 42),
        )

        binding.pathList.layoutManager = LinearLayoutManager(requireContext())
        binding.pathList.adapter = PathAdapter(path)
        binding.pathList.isNestedScrollingEnabled = false
        binding.pathList.overScrollMode = View.OVER_SCROLL_NEVER
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
