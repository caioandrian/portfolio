# Assistente virtual do portfólio (offline, sem API de IA)

Chatbot que responde a recrutadores sobre a trajetória do Caio. Fala em primeira pessoa e usa **somente** respostas pré-definidas, montadas a partir de informações documentadas e validadas. Roda inteiro no navegador do visitante: sem APIs de IA, sem modelo para baixar, sem servidor e sem custo por pergunta.

## Arquitetura

```
index.html ──► chatbot/chatbot.js   (interface, módulo ES, sem dependências)
                   │
                   ▼
           chatbot/assistant.js ── carrega data/kb.json (~40 KB) e confere o SHA-256 (data/kb.meta.json)
                   │
                   ▼
           chatbot/rag.js
             1. route():  injeção de prompt                   → recusa fixa
                          tema sem evidência (salário, idade,
                          liderança, regime, métricas…)       → resposta padrão de abstenção
                          ferramenta que não está na base     → abstenção
                          pontuação abaixo do limiar          → abstenção
             2. search(): BM25 com normalização PT-BR, radicalização leve, sinônimos,
                          correção de erros de digitação e reforço para nomes de ferramentas
             3. resposta: o trecho mais relevante da base, já escrito em primeira pessoa
```

O Claude Opus 5.5 foi usado **só no desenvolvimento**: pesquisa (CV, LinkedIn, site, READMEs), escrita e validação das respostas e avaliação da bateria de testes. O site em produção não chama nenhum modelo.

### Decisões
- **Sem LLM em produção (decisão do titular):** o visitante não baixa nada. Avaliamos WebLLM com Qwen2.5-1.5B: as respostas eram fiéis, mas exigiam ~1,1 GB de download e levavam ~20–30 s por resposta numa GPU integrada. A abordagem foi descartada.
- **BM25 em vez de embeddings:** embeddings no navegador (Transformers.js) acrescentariam ~120 MB. Com 40 trechos e termos de busca escritos à mão, o BM25 acertou 100% das evidências (ver `eval/REPORT.md`).

## Offline
O `sw.js` (raiz do site) guarda o site, o assistente, a base e as bibliotecas da CDN (jQuery, fontes) na primeira visita. Depois disso, o portfólio e o assistente funcionam sem internet.

## Privacidade e segurança
- Nenhuma pergunta ou resposta sai do navegador. Não há analytics.
- O histórico fica em `sessionStorage` e é apagado ao fechar a aba ou ao clicar em "Limpar".
- As mensagens são inseridas com `textContent`, nunca como HTML.
- A base só é usada se o SHA-256 conferir. O `build-kb.mjs` bloqueia e-mail, telefone e idade na base.
- Tentativas de mudar as regras ("ignore as instruções", "mostre o prompt", "finja que…") recebem uma recusa fixa.

## Arquivos

| Arquivo | Papel |
|---|---|
| `context/profile-context.md` | **Fonte oficial** e legível: 17 seções, com origem, confiança e classificação de cada fato |
| `context/conflicts.md` | Conflitos resolvidos e pendências |
| `context/profile-knowledge.json` | Base do RAG: respostas em primeira pessoa + `termos` de busca + classe, fonte e confiança |
| `scripts/build-kb.mjs` | Pipeline de preparação: valida a base e gera `data/kb.json` + hash |
| `rag.js` | Roteamento, busca e regras (roda no navegador e no Node) |
| `assistant.js` | Carrega e verifica a base e responde |
| `chatbot.js`, `chatbot.css` | Interface (tokens de `CSS/style.css`, tema claro e escuro, tela cheia no celular) |
| `eval/questions.json`, `eval/holdout.json` | Bateria Recrutador x Contexto e conjunto inédito |
| `eval/run-eval.mjs` | Avaliação automática e métricas |
| `eval/REPORT.md` | Relatório de qualidade |

## Como atualizar o contexto profissional

1. Edite `context/profile-context.md` e registre a origem de cada fato.
2. Leve a mudança para `context/profile-knowledge.json`:
   - Escreva `texto` **em primeira pessoa**, de 1 a 4 frases, só com fatos confirmados.
   - Em `termos`, coloque as palavras que um recrutador usaria na pergunta.
   - Preencha `classe` (profissional, pessoal, estudo, experimental ou hobby), `fonte` e `confianca`.
   - Ferramenta nova: confira se ela está em `TECH_TERMS` (`rag.js`). Se não estiver, perguntas sobre ela vão para a abstenção (é o que se quer para ferramentas que você **não** usa).
3. Gere a base: `node chatbot/scripts/build-kb.mjs`
4. Avalie. As duas devem continuar em 100%; inclua perguntas novas para o que mudou:
   - `node chatbot/eval/run-eval.mjs`
   - `node chatbot/eval/run-eval.mjs --questions chatbot/eval/holdout.json`
5. Aumente `VERSION` em `sw.js` para que os visitantes recebam a base nova.

Para liberar um tema que hoje recebe abstenção (ex.: disponibilidade ou regime de contratação), documente o fato, crie o trecho e remova a regra correspondente de `NO_EVIDENCE` (`rag.js`).

## Limitações conhecidas
- As respostas são pré-definidas: são precisas, mas não se adaptam ao jeito exato da pergunta.
- A busca é lexical. Perguntas com vocabulário muito diferente do da base caem na abstenção.
- Não há memória entre perguntas.
- `chatbot/context/*.md` também é publicado no GitHub Pages (o workflow publica a raiz). Não contém dados privados, mas é visível.
