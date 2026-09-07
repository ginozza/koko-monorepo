import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 4.5))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

primary = '#8f43cb'
secondary = '#e07a5f'
text_color = '#2c2c2c'

# Trabajadores
ax.add_patch(patches.Rectangle((0.5, 3), 2.5, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(1.75, 3.5, 'Hilo A', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

ax.add_patch(patches.Rectangle((0.5, 1), 2.5, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(1.75, 1.5, 'Hilo B', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Notificador
ax.add_patch(patches.Rectangle((7, 2), 2.5, 1, facecolor=primary, edgecolor=primary, lw=2))
ax.text(8.25, 2.5, 'Hilo\nNotificador', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Variable de condicion
ax.add_patch(patches.Polygon([[4,2], [4.5,3], [5.5,3], [6,2], [5.5,1], [4.5,1]], facecolor='#f5f4ed', edgecolor=primary, lw=2))
ax.text(5, 2, 'Var.\nCondición', color=text_color, fontsize=10, ha='center', va='center', fontweight='bold')

# Edges
ax.annotate('wait() - Durmiendo', xy=(4.2, 2.8), xytext=(3, 3.5),
            arrowprops=dict(facecolor=secondary, edgecolor=secondary, arrowstyle='->', lw=2, linestyle='dashed'),
            color=secondary, fontsize=10, ha='center', fontweight='bold')

ax.annotate('wait() - Durmiendo', xy=(4.2, 1.2), xytext=(3, 1.5),
            arrowprops=dict(facecolor=secondary, edgecolor=secondary, arrowstyle='->', lw=2, linestyle='dashed'),
            color=secondary, fontsize=10, ha='center', fontweight='bold')

ax.annotate('broadcast()\n¡Despierta a todos!', xy=(6, 2.5), xytext=(7, 2.5),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=primary, fontsize=10, ha='right', va='bottom', fontweight='bold')

ax.set_xlim(0, 10)
ax.set_ylim(0, 5)
ax.axis('off')

plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
