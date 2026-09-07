import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 4))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

# Colors
primary = '#8f43cb'
secondary = '#e07a5f'
text_color = '#2c2c2c'

# Draw Hilo A
ax.add_patch(patches.Rectangle((1, 3), 2, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(2, 3.5, 'Hilo A', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Draw Hilo B
ax.add_patch(patches.Rectangle((1, 1), 2, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(2, 1.5, 'Hilo B', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Draw Mutex
ax.add_patch(patches.Rectangle((4.5, 2), 1, 1, facecolor=primary, edgecolor=primary, lw=2))
ax.text(5, 2.5, 'Mutex\n(Candado)', color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

# Draw Resource
ax.add_patch(patches.Rectangle((7.5, 1.8), 2.2, 1.4, facecolor='#f5f4ed', edgecolor=primary, lw=2, linestyle='--'))
ax.text(8.6, 2.5, 'Recurso\nCompartido', color=text_color, fontsize=10, ha='center', va='center', fontweight='bold')

# Edges
ax.annotate('lock()', xy=(4.2, 2.5), xytext=(3.6, 3.6),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=text_color, fontsize=10, ha='center')

ax.annotate('Acceso exclusivo', xy=(7, 2.5), xytext=(6.2, 2.8),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=text_color, fontsize=9, ha='center')

ax.annotate('lock() - BLOQUEADO', xy=(4.2, 2.5), xytext=(3.6, 1.4),
            arrowprops=dict(facecolor=secondary, edgecolor=secondary, arrowstyle='->', lw=2, linestyle='dashed'),
            color=secondary, fontsize=10, ha='center', fontweight='bold')

ax.set_xlim(0, 10.5)
ax.set_ylim(-1, 5)
ax.axis('off')
ax.text(10.4, -0.9, ' ', alpha=0)

plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
