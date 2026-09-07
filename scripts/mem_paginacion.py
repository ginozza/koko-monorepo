import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 5))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

# Memoria Lógica
ax.text(1, 4.5, "Memoria Lógica (Páginas)", fontsize=12, fontweight='bold', color='#2c2c2c', ha='center')
for i in range(4):
    rect = patches.Rectangle((0, i), 2, 0.9, linewidth=1, edgecolor='#2c2c2c', facecolor='#8f43cb', alpha=0.7)
    ax.add_patch(rect)
    ax.text(1, i + 0.45, f"Página {3-i}", color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

# Tabla de páginas
ax.text(4, 4.5, "Tabla de Páginas", fontsize=12, fontweight='bold', color='#2c2c2c', ha='center')
for i in range(4):
    rect = patches.Rectangle((3.5, i), 1, 0.9, linewidth=1, edgecolor='#2c2c2c', facecolor='#e07a5f', alpha=0.8)
    ax.add_patch(rect)
    # Mapping: P0 -> M2, P1 -> M0, P2 -> M3, P3 -> M1
    mappings = [1, 3, 0, 2] # reversed for plot
    ax.text(4, i + 0.45, f"{mappings[i]}", color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

# Arrows
arrows = [(1, 2, 0), (0, 3, 1), (3, 0, 2), (2, 1, 3)]
for logic_idx, phys_idx, val in arrows:
    ax.annotate('', xy=(3.5, logic_idx + 0.45), xytext=(2, logic_idx + 0.45),
                arrowprops=dict(arrowstyle="->", color='#2c2c2c'))
    ax.annotate('', xy=(6, phys_idx + 0.45), xytext=(4.5, logic_idx + 0.45),
                arrowprops=dict(arrowstyle="->", color='#2c2c2c'))

# Memoria Física
ax.text(7, 4.5, "Memoria Física (Marcos)", fontsize=12, fontweight='bold', color='#2c2c2c', ha='center')
for i in range(4):
    rect = patches.Rectangle((6, i), 2, 0.9, linewidth=1, edgecolor='#2c2c2c', facecolor='#8f43cb', alpha=0.7)
    ax.add_patch(rect)
    ax.text(7, i + 0.45, f"Marco {3-i}", color='#f5f4ed', fontsize=10, ha='center', va='center', fontweight='bold')

ax.set_xlim(-1, 10)
ax.set_ylim(-1.5, 5.5)
ax.axis('off')
ax.text(9.5, -1.4, ' ', alpha=0)

plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
