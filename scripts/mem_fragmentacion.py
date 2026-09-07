import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))
# fig.patch.set_facecolor('#f5f4ed')

# Fragmentación Externa
ax1.set_facecolor('#f5f4ed')
# Blocks
blocks1 = [(0, 2, '#8f43cb', 'Proc A'), (2, 1, '#f5f4ed', 'Hueco'), (3, 2, '#8f43cb', 'Proc B'), (5, 1, '#f5f4ed', 'Hueco'), (6, 2, '#8f43cb', 'Proc C')]
for start, height, color, text in blocks1:
    edge = '#2c2c2c' if color == '#f5f4ed' else '#8f43cb'
    rect = patches.Rectangle((0, start), 2, height, linewidth=1, edgecolor=edge, facecolor=color, alpha=0.8 if color != '#f5f4ed' else 1)
    ax1.add_patch(rect)
    t_color = '#2c2c2c' if color == '#f5f4ed' else '#f5f4ed'
    ax1.text(1, start + height/2, text, color=t_color, ha='center', va='center', fontweight='bold')
ax1.set_xlim(-0.5, 2.5)
ax1.set_ylim(0, 8)
ax1.axis('off')

# Fragmentación Interna
ax2.set_facecolor('#f5f4ed')
# Blocks
blocks2 = [(0, 2, '#8f43cb', 'Página 1'), (2, 2, '#8f43cb', 'Página 2')]
for start, height, color, text in blocks2:
    rect = patches.Rectangle((0, start), 2, height, linewidth=1, edgecolor='#2c2c2c', facecolor=color, alpha=0.8)
    ax2.add_patch(rect)
    ax2.text(1, start + height/2, text, color='#f5f4ed', ha='center', va='center', fontweight='bold')

# Last page partially filled
rect = patches.Rectangle((0, 4), 2, 2, linewidth=1, edgecolor='#2c2c2c', facecolor='#f5f4ed')
ax2.add_patch(rect)
rect_fill = patches.Rectangle((0, 4), 2, 1.2, linewidth=0, facecolor='#8f43cb', alpha=0.8)
ax2.add_patch(rect_fill)
ax2.text(1, 4.6, 'Datos', color='#f5f4ed', ha='center', va='center', fontweight='bold')
ax2.text(1, 5.5, 'Desperdicio', color='#e07a5f', ha='center', va='center', fontweight='bold')

ax2.set_xlim(-0.5, 2.5)
ax2.set_ylim(0, 8)
ax2.axis('off')

plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
