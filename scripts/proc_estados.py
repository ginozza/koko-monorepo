import graphviz

dot = graphviz.Digraph(format='png')
dot.attr(bgcolor='transparent', fontcolor='#2c2c2c')

dot.attr('node', style='filled', fillcolor='#8f43cb', fontcolor='white', fontname='Arial', shape='box', rounded='true')
dot.attr('edge', color='#e07a5f', fontcolor='#2c2c2c', fontname='Arial', penwidth='2')

dot.node('Nuevo', 'Nuevo')
dot.node('Listo', 'Listo')
dot.node('Ejecucion', 'Ejecución')
dot.node('Terminado', 'Terminado')
dot.node('Bloqueado', 'Bloqueado')

dot.edge('Nuevo', 'Listo', label='Admitido')
dot.edge('Listo', 'Ejecucion', label='Planificador\n(Activador)')
dot.edge('Ejecucion', 'Listo', label='Fin de tiempo\n(Interrupción)')
dot.edge('Ejecucion', 'Terminado', label='Exit')
dot.edge('Ejecucion', 'Bloqueado', label='Solicita E/S\no evento')
dot.edge('Bloqueado', 'Listo', label='Fin de E/S')

dot.render('output', format='png')
