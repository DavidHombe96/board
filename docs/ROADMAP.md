# Roadmap — Board

Estado de cada fase. Actualizar sempre que uma tarefa muda o estado de uma funcionalidade
(ver "Definição de concluído" em `.claude/skills/intelligent-whiteboard-engineer/SKILL.md`).

Legenda: ✅ concluído · 🟡 feito com pendências · ❌ por fazer

## Fase 1 — MVP: Quadro funcional · 🟡 quase concluída

| Funcionalidade | Estado | Notas |
|---|---|---|
| Escrita com os dedos | ✅ | Traço ao vivo na thread de UI (Reanimated + Skia); confirmado no telemóvel |
| Fundo preto e traços brancos | ✅ | Ardósia quase preta e giz com grão e largura variável (decisão de produto) |
| Undo / Redo | ✅ | Histórico por snapshots, limite de 100 passos; limpar e apagar também se desfazem |
| Borracha | ✅ | Dois modos: **Apagar área** e **Apagar traço** (1 gesto = 1 passo de undo) |
| Espessura do marcador | ✅ | 5 espessuras (3–14) |
| Limpar quadro | ✅ | Pode ser desfeito |

### Critérios de conclusão

| Critério | Estado |
|---|---|
| Desenhar sem interrupções | ✅ |
| Funciona com touch **e rato** | ❌ A versão web falha no arranque (Skia usado antes de o CanvasKit carregar, em `ToolButton.tsx`). Rato em Android/iPad não testado. |
| Undo e Redo correctos | ✅ testado (lógica do reducer) |
| A borracha apaga traços | ✅ testado (reducer + hit-test) |
| Espessura alterável | ✅ |
| Limpar remove tudo | ✅ testado |
| Sem perda de desempenho | ✅ hit-test da borracha ≈ 2,5 ms/frame com 1000 traços (medido em PC; num telemóvel será mais lento) |

### Pendências para fechar a Fase 1

1. Pôr a web a funcionar (carregar CanvasKit antes do quadro; criar ícones Skia só ao desenhar).
2. Corrigir 7 erros de lint do React Compiler em `DrawingCanvas.tsx` (refs lidos durante o render; shared values com `.value`).
3. Configurar `jest-expo` e adicionar os testes da lógica (reducer, geometria do traço, hit-test).

_Última verificação: 2026-12-10 — `tsc` ✅ · bundle Android ✅ · lint ❌ (7 erros) · web ❌._

## Fase 2 — Gestão de quadros · ❌ por iniciar

Auto Save · Criar e eliminar quadros · Exportar PNG · Histórico · Zoom e Pan

## Fase 3 — Ferramentas inteligentes · ❌ por iniciar

Reconhecimento de escrita · Reconhecimento de formas · Equações matemáticas · Templates

## Fase 4 — Inteligência Artificial · ❌ por iniciar

AI Assistant · Resumo de quadros · Conversão para diagramas · Organização automática de notas
