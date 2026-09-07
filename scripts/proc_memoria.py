import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(4, 6))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

# Draw rectangles for segments
segments = [
    ('Stack (crece hacia abajo)', '#8f43cb', 0.8, 0.2),
    ('↓', '#f5f4ed', 0.7, 0.1),
    ('↑', '#f5f4ed', 0.6, 0.1),
    ('Heap (crece hacia arriba)', '#e07a5f', 0.4, 0.2),
    ('Datos', '#8f43cb', 0.2, 0.2),
    ('Texto (Código)', '#8f43cb', 0.0, 0.2)
]

for text, color, y, h in segments:
    if color != '#f5f4ed':
        rect = patches.Rectangle((0.1, y), 0.8, h, facecolor=color, edgecolor='#2c2c2c', lw=1.5)
        ax.add_patch(rect)
        ax.text(0.5, y + h/2, text, color='white', ha='center', va='center', fontsize=12, fontweight='bold')
    else:
        ax.text(0.5, y + h/2, text, color='#2c2c2c', ha='center', va='center', fontsize=16, fontweight='bold')

ax.set_xlim(0, 1.2)
ax.set_ylim(-0.2, 1)
ax.axis('off')
ax.text(1.15, -0.15, ' ', alpha=0)

plt.tight_layout()
plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
