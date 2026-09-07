import graphviz

dot = graphviz.Digraph(format='png')
dot.attr(bgcolor='transparent', rankdir='TB', splines='ortho')

dot.attr('node', shape='box', style='filled', fontname='Arial', fontsize='12')
dot.attr('edge', fontname='Arial', fontsize='10', color='#2c2c2c')

# Padre
dot.node('P1', 'Proceso Padre\nPID: 1000', fillcolor='#8f43cb', fontcolor='white')

# Hijos
dot.node('P2', 'Proceso Hijo 1\nPID: 1001', fillcolor='#e07a5f', fontcolor='white')
dot.node('P3', 'Proceso Hijo 2\nPID: 1002', fillcolor='#e07a5f', fontcolor='white')

# Nietos
dot.node('P4', 'Proceso Nieto\nPID: 1003', fillcolor='#9b59d6', fontcolor='white')

# Edges
dot.edge('P1', 'P2', label=' fork() = 1001')
dot.edge('P1', 'P3', label=' fork() = 1002')
dot.edge('P2', 'P4', label=' fork() = 1003')

dot.render('output')
print("Generado output.png (fork)")
