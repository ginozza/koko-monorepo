import graphviz

dot = graphviz.Digraph(format='png')
dot.attr(bgcolor='transparent', fontcolor='#2c2c2c', rankdir='LR')

dot.attr('node', style='filled', fillcolor='#8f43cb', fontcolor='white', fontname='Arial', shape='box', rounded='true')
dot.attr('edge', color='#e07a5f', fontcolor='#2c2c2c', fontname='Arial', penwidth='2')

dot.node('Padre', 'Proceso Padre\n(Escritor)')
dot.node('Hijo', 'Proceso Hijo\n(Lector)')

dot.node('Pipe', 'Pipe (Buffer en Kernel)', shape='cylinder', fillcolor='#e07a5f')

dot.edge('Padre', 'Pipe', label='write(fd[1])')
dot.edge('Pipe', 'Hijo', label='read(fd[0])')

dot.render('output', format='png')
