import { MessageSquare, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const CommunitySection = () => {
  return (
    <section className="w-full bg-terracotta text-white relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-black/20 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] bg-[#6b2c9a] rounded-full blur-[150px]"></div>
      </div>

      <div className="container relative mx-auto px-4 md:px-8 py-32">
        <div className="max-w-4xl mx-auto text-center">

          <h2 className="text-4xl font-serif font-bold tracking-tight md:text-5xl lg:text-7xl mb-8 leading-tight">
            Monitorías en vivo y<br/>
            <span className="text-white/70 italic">Comunidad Integrada.</span>
          </h2>
          
          <p className="text-xl text-white/90 leading-relaxed mb-12 max-w-2xl mx-auto font-light">
            Únete a sesiones grupales donde mentores expertos te destraban analizando tu propio código. Discute soluciones y colabora con otros ingenieros directamente en la plataforma.
          </p>

          <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto mb-16 text-left">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-sm hover:bg-white/10 transition-colors">
              <Video className="w-8 h-8 mb-4 text-[#a3d9a5]" />
              <h3 className="text-xl font-bold mb-2">Sesiones en Vivo</h3>
              <p className="text-white/80 text-sm leading-relaxed">
                3 sesiones mensuales por rama. Comparte pantalla, haz preguntas sobre algoritmos o memoria, y resuelve tus dudas en el acto con un monitor experto.
              </p>
            </div>
            
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-sm hover:bg-white/10 transition-colors">
              <MessageSquare className="w-8 h-8 mb-4 text-[#ffd166]" />
              <h3 className="text-xl font-bold mb-2">Foros de la Plataforma</h3>
              <p className="text-white/80 text-sm leading-relaxed">
                Hilos de discusión integrados en cada ejercicio. Estudiantes ayudando a estudiantes sin salir de tu entorno de aprendizaje.
              </p>
            </div>
          </div>

          <Button asChild size="lg" className="bg-white text-terracotta hover:bg-ivory shadow-xl font-bold px-10 h-14 text-base rounded-xl transition-transform hover:scale-105">
            <Link to="/register">
              Únete a Koko Academy
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CommunitySection;
