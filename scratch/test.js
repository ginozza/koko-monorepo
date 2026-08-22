const TOKEN_RE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*]+\*|~~[^~]+~~|__LATEX_TOKEN_\d+__)/g;
console.log('test __LATEX_TOKEN_0__ test'.split(TOKEN_RE));
