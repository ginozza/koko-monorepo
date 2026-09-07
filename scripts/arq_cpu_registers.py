import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(6, 5))

# CPU Box
cpu = patches.Rectangle((0.5, 0.5), 5, 4, facecolor='#f5f4ed', edgecolor='#8f43cb', lw=3, linestyle='-')
ax.add_patch(cpu)
ax.text(3, 4.2, 'CPU (Unidad Central de Procesamiento)', fontsize=14, fontweight='bold', color='#8f43cb', ha='center')

# ALU
alu = patches.Polygon([[3.5, 2.5], [4.5, 2.5], [4.2, 1.5], [4.0, 1.8], [3.8, 1.5]], facecolor='#e07a5f', edgecolor='#2c2c2c', lw=2)
ax.add_patch(alu)
ax.text(4, 2.1, 'ALU', fontsize=12, fontweight='bold', color='white', ha='center', va='center')

# Registers Box
regs = patches.Rectangle((0.8, 1), 2, 3, facecolor='#9b59d6', edgecolor='#2c2c2c', lw=2)
ax.add_patch(regs)
ax.text(1.8, 3.8, 'Registros', fontsize=12, fontweight='bold', color='white', ha='center', va='center')

# Specific Registers
ax.add_patch(patches.Rectangle((1, 3.1), 1.6, 0.4, facecolor='white', edgecolor='#2c2c2c', lw=1))
ax.text(1.8, 3.3, 'PC (Program Counter)', fontsize=9, fontweight='bold', color='#2c2c2c', ha='center', va='center')

ax.add_patch(patches.Rectangle((1, 2.6), 1.6, 0.4, facecolor='white', edgecolor='#2c2c2c', lw=1))
ax.text(1.8, 2.8, 'IR (Instruction Reg)', fontsize=9, fontweight='bold', color='#2c2c2c', ha='center', va='center')

ax.add_patch(patches.Rectangle((1, 2.1), 1.6, 0.4, facecolor='white', edgecolor='#2c2c2c', lw=1))
ax.text(1.8, 2.3, 'SP (Stack Pointer)', fontsize=9, fontweight='bold', color='#2c2c2c', ha='center', va='center')

ax.add_patch(patches.Rectangle((1, 1.2), 1.6, 0.8, facecolor='white', edgecolor='#2c2c2c', lw=1))
ax.text(1.8, 1.6, 'Registros de\nPropsito General\n(R1, R2, ...)', fontsize=9, color='#2c2c2c', ha='center', va='center')

# Arrows
ax.annotate('', xy=(3.5, 2), xytext=(2.8, 2), arrowprops=dict(arrowstyle='<->', lw=2, color='#2c2c2c'))
ax.text(3.15, 2.1, 'Datos', fontsize=8, ha='center')

# Control Unit
cu = patches.Rectangle((3, 3), 2, 0.8, facecolor='#b787eb', edgecolor='#2c2c2c', lw=2)
ax.add_patch(cu)
ax.text(4, 3.4, 'Unidad de Control', fontsize=10, fontweight='bold', color='white', ha='center', va='center')

ax.annotate('', xy=(4, 2.5), xytext=(4, 3), arrowprops=dict(arrowstyle='->', lw=2, color='#2c2c2c'))

# Watermark padding
ax.set_xlim(0, 6.5)
ax.set_ylim(0, 5.5)
ax.text(6.4, 0.1, ' ', alpha=0)
ax.axis('off')

plt.tight_layout()
plt.savefig('output.png', bbox_inches='tight', dpi=300, transparent=True)
