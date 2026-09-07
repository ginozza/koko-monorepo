import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(6, 5))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

# Draw pyramid
levels = ["Registros CPU", "Caché L1", "Caché L2 / L3", "Memoria RAM", "Almacenamiento (Disco)"]
colors = ['#8f43cb', '#9b59d6', '#a970e1', '#b787eb', '#e07a5f']

width = 1.0
height = 0.5
y = 0

for i, level in enumerate(reversed(levels)):
    x_offset = (5 - i) * 0.1
    current_width = width + i * 0.4
    
    polygon = patches.Polygon([
        (2.5 - current_width/2, y),
        (2.5 + current_width/2, y),
        (2.5 + (current_width - 0.5)/2, y + height),
        (2.5 - (current_width - 0.5)/2, y + height)
    ], closed=True, facecolor=colors[i], edgecolor='none', lw=2)
    ax.add_patch(polygon)
    
    text_color = '#f5f4ed' if i < 4 else '#2c2c2c'
    ax.text(2.5, y + height/2, level, ha='center', va='center', fontsize=9, fontweight='bold', color=text_color)
    y += height

ax.set_xlim(0, 5.5)
ax.set_ylim(0, 2.7)
ax.text(3.9, 1.25, "Más rápido\nMás caro\nMenos capacidad", ha='left', va='center', fontsize=9, color='#2c2c2c', style='italic')
ax.annotate('', xy=(5.2, 2.2), xytext=(5.2, 0.3), arrowprops=dict(arrowstyle='->', color='#2c2c2c', lw=2))

plt.axis('off')
plt.tight_layout()
plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
