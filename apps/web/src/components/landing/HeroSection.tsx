import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

const HeroSection = () => {
  return (
    <section className="relative flex min-h-screen items-center overflow-hidden pt-16">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/3 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-[120px]" />
        <div className="absolute right-1/4 top-2/3 h-[300px] w-[300px] rounded-full bg-secondary/5 blur-[100px]" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
          {/* Text */}
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-medium text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse-glow" />
              Teoria, monitoria, practica
            </div>
            <h1 className="mb-6 text-4xl font-extrabold leading-tight tracking-tight text-foreground md:text-5xl lg:text-6xl">
              Aprende compiladores, inteligencia artificial y sistemas operativos.
            </h1>
            <p className="mb-8 text-lg text-muted-foreground leading-relaxed">
              Aprende a tu ritmo, con motivación y con los mejores.
            </p>
            <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
              Explorar rutas
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Terminal decoration */}
          <div className="hidden lg:block">
            <div className="rounded-lg border border-border/50 bg-card/50 shadow-2xl shadow-primary/5">
              <div className="flex items-center gap-2 border-b border-border/50 px-4 py-3">
                <div className="h-3 w-3 rounded-full bg-destructive/60" />
                <div className="h-3 w-3 rounded-full bg-yellow-500/60" />
                <div className="h-3 w-3 rounded-full bg-success/60" />
                <span className="ml-3 font-mono text-xs text-muted-foreground">threads.c</span>
              </div>
              <pre className="overflow-hidden p-5 font-mono text-sm leading-relaxed">
                <code>
                  <span className="block"><span className="text-[#569cd6]">#include</span> <span className="text-[#d4d4d4]">&lt;pthread.h&gt;</span></span>
                  <span className="block"><span className="text-[#569cd6]">#include</span> <span className="text-[#d4d4d4]">&lt;stdio.h&gt;</span></span>
                  <span className="block"> </span>
                  <span className="block"><span className="text-[#4ec9b0]">void</span><span className="text-[#d4d4d4]">* </span><span className="text-[#dcdcaa]">worker</span><span className="text-[#d4d4d4]">(</span><span className="text-[#4ec9b0]">void</span><span className="text-[#d4d4d4]">* arg) {'{'}</span></span>
                  <span className="block text-[#d4d4d4]">  int id = *(int*)arg;</span>
                  <span className="block"><span className="text-[#dcdcaa]">  printf</span><span className="text-[#d4d4d4]">(</span><span className="text-[#ce9178]">"thread %d running\\n"</span><span className="text-[#d4d4d4]">, id);</span></span>
                  <span className="block"><span className="text-[#c586c0]">  return</span><span className="text-[#b5cea8]"> NULL</span><span className="text-[#d4d4d4]">;</span></span>
                  <span className="block text-[#d4d4d4]">{'}'}</span>
                  <span className="block"> </span>
                  <span className="block"><span className="text-[#4ec9b0]">int</span><span className="text-[#d4d4d4]"> </span><span className="text-[#dcdcaa]">main</span><span className="text-[#d4d4d4]">(</span><span className="text-[#4ec9b0]">void</span><span className="text-[#d4d4d4]">) {'{'}</span></span>
                  <span className="block text-[#d4d4d4]">  pthread_t t; int id = 1;</span>
                  <span className="block"><span className="text-[#dcdcaa]">  pthread_create</span><span className="text-[#d4d4d4]">(&amp;t, NULL, worker, &amp;id); </span><span className="text-[#dcdcaa]">pthread_join</span><span className="text-[#d4d4d4]">(t, NULL);</span></span>
                  <span className="block"><span className="text-[#c586c0]">  return</span><span className="text-[#b5cea8]"> 0</span><span className="text-[#d4d4d4]">;</span></span>
                  <span className="block text-[#d4d4d4]">{'}'}</span>
                </code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
