import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(9, 4))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

primary = '#8f43cb'
secondary = '#e07a5f'
text_color = '#2c2c2c'

# Productor
ax.add_patch(patches.Rectangle((0.5, 2.5), 2, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(1.5, 3.0, 'Productor', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Consumidor
ax.add_patch(patches.Rectangle((7.5, 2.5), 2, 1, facecolor=secondary, edgecolor=primary, lw=2))
ax.text(8.5, 3.0, 'Consumidor', color='#f5f4ed', fontsize=12, ha='center', va='center', fontweight='bold')

# Buffer
ax.add_patch(patches.Rectangle((3.5, 2.5), 3, 1, facecolor='#f5f4ed', edgecolor=primary, lw=2))
for i in range(1, 3):
    ax.plot([3.5 + i, 3.5 + i], [2.5, 3.5], color=primary, lw=2)
ax.text(4, 3.0, 'Item', color=text_color, fontsize=10, ha='center', va='center')
ax.text(5, 3.0, 'Item', color=text_color, fontsize=10, ha='center', va='center')
ax.text(6, 3.0, '...', color=text_color, fontsize=12, ha='center', va='center')
ax.text(5, 3.8, 'Buffer (Cola)', color=text_color, fontsize=12, ha='center', va='center', fontweight='bold')

# Semaphores
ax.add_patch(patches.Circle((5, 1.2), 0.5, facecolor=primary, edgecolor=primary, lw=2))
ax.text(5, 1.2, 'sem_\nvacios', color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

ax.add_patch(patches.Circle((5, 0), 0.5, facecolor=primary, edgecolor=primary, lw=2))
ax.text(5, 0, 'sem_\nllenos', color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

# Edges
ax.annotate('produce()', xy=(3.5, 3.0), xytext=(2.5, 3.0),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=text_color, fontsize=10, ha='center', va='bottom')

ax.annotate('consume()', xy=(7.5, 3.0), xytext=(6.5, 3.0),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=text_color, fontsize=10, ha='center', va='bottom')

ax.annotate('wait()', xy=(4.5, 1.2), xytext=(2.5, 2.5),
            arrowprops=dict(facecolor=secondary, edgecolor=secondary, arrowstyle='->', lw=2),
            color=secondary, fontsize=10, ha='center')

ax.annotate('post()', xy=(7.5, 1.2), xytext=(5.5, 1.2),
            arrowprops=dict(facecolor=primary, edgecolor=primary, arrowstyle='->', lw=2),
            color=primary, fontsize=10, ha='center')

ax.set_xlim(0, 10)
ax.set_ylim(-1, 5)
ax.axis('off')

plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
