// Rota aninhada: o catch-all api/[...path].ts só casa 1 segmento na Vercel.
// Re-export fino do handler único (despacha por req.url); sem lógica duplicada.
export { default } from '../../[...path].js';
