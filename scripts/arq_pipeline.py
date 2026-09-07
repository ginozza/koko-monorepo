import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 4))
# fig.patch.set_facecolor('#f5f4ed')
# ax.set_facecolor('#f5f4ed')

etapas = ["IF\n(Fetch)", "ID\n(Decode)", "EX\n(Execute)", "MEM\n(Memory)", "WB\n(WriteBack)"]
colores = ['#8f43cb', '#9b59d6', '#a970e1', '#b787eb', '#e07a5f']

y_start = 3
x_start = 1

for j, inst in enumerate(["Instr 1", "Instr 2", "Instr 3"]):
    ax.text(x_start - 0.8, y_start - j - 0.25, inst, color='#2c2c2c', fontweight='bold', fontsize=10, va='center')
    for i, etapa in enumerate(etapas):
        rect = patches.Rectangle((x_start + i + j, y_start - j - 0.5), 0.9, 0.5, facecolor=colores[i], edgecolor='#f5f4ed', lw=2)
        ax.add_patch(rect)
        ax.text(x_start + i + j + 0.45, y_start - j - 0.25, etapa, ha='center', va='center', color='#f5f4ed' if i < 4 else '#2c2c2c', fontsize=8, fontweight='bold')

for i in range(7):
    ax.text(x_start + i + 0.45, 3.7, f"Ciclo {i+1}", ha='center', va='center', color='#2c2c2c', fontsize=9, style='italic')

ax.set_xlim(0, 9)
ax.set_ylim(0.5, 4)
plt.axis('off')
plt.tight_layout()
plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
