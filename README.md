# Board

**Quadro digital para escrever e desenhar com os dedos, com a sensação de giz numa ardósia.**

Board é uma aplicação móvel (React Native + Expo) que transforma o ecrã num quadro de giz: escreves e desenhas à mão livre, apagas, desfazes e recomeças, sem atrasos. O objectivo é evoluir de um quadro simples para uma ferramenta que reconhece o que escreves e usa Inteligência Artificial para organizar as tuas ideias.

> Estado: **Fase 1 (MVP) — v0.1.0**. Ver [roadmap](docs/ROADMAP.md).

## Funcionalidades

- **Escrita com os dedos** — o traço acompanha o dedo frame a frame (desenhado na thread de UI).
- **Giz sobre ardósia** — traço com grão e largura variável: mais cheio devagar, mais fino depressa. Com caneta, usa a pressão real.
- **Desfazer / Refazer** — incluindo limpar o quadro e apagar.
- **Borracha com dois modos**
  - *Apagar área*: apaga tudo por onde passa.
  - *Apagar traço*: toca num traço e ele desaparece inteiro.
- **Espessura do giz** — 5 tamanhos.
- **Limpar quadro** — com possibilidade de desfazer.

## Stack

| | |
|---|---|
| Framework | [Expo](https://expo.dev) SDK 58 · React Native 0.88 · React 19 · TypeScript |
| Navegação | Expo Router (rotas em `src/app/`) |
| Desenho | [@shopify/react-native-skia](https://shopify.github.io/react-native-skia/) |
| Gestos | React Native Gesture Handler 3 |
| Animação / UI thread | Reanimated 4 + Worklets |
| Compilação | React Compiler activo |

## Como correr

Requisitos: Node.js LTS e a app **Expo Go** no telemóvel (ou um emulador Android / simulador iOS).

```bash
git clone https://github.com/DavidHombe96/board.git
cd board
npm install
npx expo start
```

Lê o QR code com o Expo Go (Android) ou com a câmara (iOS). Se algum módulo nativo não estiver disponível no Expo Go, usa uma development build:

```bash
npx expo run:android   # ou: npx expo run:ios
```

### Comandos úteis

```bash
npx expo start -c      # arrancar limpando a cache do Metro
npx tsc --noEmit       # verificar tipos
npx expo lint          # lint
```

## Estrutura

```
src/
  app/              # rotas (Expo Router)
  components/
    canvas/         # DrawingCanvas: gestos, traço ao vivo e traços terminados
    toolbar/        # barra de ferramentas e ícones
  hooks/            # useDrawing: estado do quadro e histórico (undo/redo)
  utils/            # geometria do traço, textura do giz, deteção da borracha de traço
  constants/        # cores, espessuras e afinação do giz (CHALK_CONFIG)
  types/            # tipos do desenho
docs/
  ROADMAP.md        # estado de cada fase
```

## Roadmap

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 — MVP | Escrita, undo/redo, borracha, espessura, limpar | 🟡 quase concluída |
| 2 — Gestão de quadros | Auto save, vários quadros, exportar PNG, histórico, zoom e pan | Por iniciar |
| 3 — Ferramentas inteligentes | Reconhecimento de escrita, formas e equações; templates | Por iniciar |
| 4 — Inteligência Artificial | Assistente, resumos, conversão em diagramas, organização de notas | Por iniciar |

Pendências da Fase 1 e detalhe de cada fase em [docs/ROADMAP.md](docs/ROADMAP.md).

### Limitações conhecidas

- A versão **web** ainda não funciona (o Skia precisa de carregar o CanvasKit antes do quadro).

## Contribuir

- Commits em **inglês**, no formato [Conventional Commits](https://www.conventionalcommits.org/) — ex.: `feat(eraser): add stroke eraser mode`.
- Um branch por tarefa (`feat/...`, `fix/...`, `docs/...`) e merge por Pull Request.
- Antes de cada commit: `npx tsc --noEmit`.

Regras completas em [`.claude/skills/intelligent-whiteboard-engineer/SKILL.md`](.claude/skills/intelligent-whiteboard-engineer/SKILL.md) (secção 11).

## Licença

Distribuído sob a licença [MIT](LICENSE).

## Autor

**David Hombe** — [@DavidHombe96](https://github.com/DavidHombe96)
