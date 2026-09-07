import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(6, 4))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

# Draw boxes
box_width = 1.5
box_height = 0.8
centers = {
    'Fetch': (3, 3),
    'Decode': (4.5, 1),
    'Execute': (1.5, 1)
}

for text, (cx, cy) in centers.items():
    rect = patches.Rectangle((cx - box_width/2, cy - box_height/2), box_width, box_height, 
                             facecolor='#8f43cb', edgecolor='#f5f4ed', lw=2, zorder=2)
    ax.add_patch(rect)
    ax.text(cx, cy, text, ha='center', va='center', color='#f5f4ed', fontsize=12, fontweight='bold', zorder=3)

# Draw arrows
ax.annotate('', xy=(4.2, 1.4), xytext=(3.3, 2.6), 
            arrowprops=dict(arrowstyle='-|>', color='#e07a5f', lw=3, shrinkA=5, shrinkB=5))
ax.annotate('', xy=(2.2, 1), xytext=(3.7, 1), 
            arrowprops=dict(arrowstyle='-|>', color='#e07a5f', lw=3, shrinkA=5, shrinkB=5))
ax.annotate('', xy=(2.7, 2.6), xytext=(1.8, 1.4), 
            arrowprops=dict(arrowstyle='-|>', color='#e07a5f', lw=3, shrinkA=5, shrinkB=5))

ax.set_xlim(0, 6)
ax.set_ylim(0, 4)
plt.axis('off')
plt.tight_layout()
plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
