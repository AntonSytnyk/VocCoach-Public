package com.vocabcoach.app

enum class PathState { DONE, CURRENT, LOCKED }

data class PathNode(
    val label: String,
    val state: PathState,
    val offsetDp: Int = 0,
)
