package com.vocabcoach.app

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView
import com.vocabcoach.app.databinding.ItemPathNodeBinding

class PathAdapter(
    private val items: List<PathNode>,
) : RecyclerView.Adapter<PathAdapter.Holder>() {

    private var rowHeightPx = ViewGroup.LayoutParams.WRAP_CONTENT

    class Holder(val binding: ItemPathNodeBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemPathNodeBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return Holder(binding)
    }

    override fun getItemCount(): Int = items.size

    override fun onAttachedToRecyclerView(recyclerView: RecyclerView) {
        super.onAttachedToRecyclerView(recyclerView)
        val applyHeights = {
            val h = recyclerView.height - recyclerView.paddingTop - recyclerView.paddingBottom
            if (h > 0 && items.isNotEmpty()) {
                val next = (h / items.size).coerceAtLeast(1)
                if (next != rowHeightPx) {
                    rowHeightPx = next
                    for (i in 0 until recyclerView.childCount) {
                        val child = recyclerView.getChildAt(i)
                        val lp = child.layoutParams
                        if (lp.height != next) {
                            lp.height = next
                            child.layoutParams = lp
                        }
                    }
                }
            }
        }
        recyclerView.post(applyHeights)
        recyclerView.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
            recyclerView.post(applyHeights)
        }
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = items[position]
        val b = holder.binding
        val density = b.root.resources.displayMetrics.density

        if (rowHeightPx > 0) {
            val lp = b.root.layoutParams
            if (lp.height != rowHeightPx) {
                lp.height = rowHeightPx
                b.root.layoutParams = lp
            }
        }

        b.nodeLabel.text = item.label
        b.nodeColumn.translationX = item.offsetDp * density

        when (item.state) {
            PathState.DONE -> {
                b.nodeCircle.setBackgroundResource(R.drawable.bg_node_done)
                b.nodeIcon.setImageResource(R.drawable.ic_check)
                b.nodeIcon.setColorFilter(ContextCompat.getColor(b.root.context, R.color.brand_d))
                b.nodePop.visibility = View.GONE
            }
            PathState.CURRENT -> {
                b.nodeCircle.setBackgroundResource(R.drawable.bg_node_current)
                b.nodeIcon.setImageResource(R.drawable.ic_star)
                b.nodeIcon.clearColorFilter()
                b.nodePop.visibility = View.VISIBLE
                b.nodePop.text = if (position == 0) {
                    b.root.context.getString(R.string.path_start)
                } else {
                    b.root.context.getString(R.string.path_continue)
                }
            }
            PathState.LOCKED -> {
                b.nodeCircle.setBackgroundResource(R.drawable.bg_node_locked)
                b.nodeIcon.setImageResource(R.drawable.ic_lock)
                b.nodeIcon.clearColorFilter()
                b.nodePop.visibility = View.GONE
            }
        }
    }
}
