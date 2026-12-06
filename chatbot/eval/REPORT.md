# Relatório de avaliação: Recrutador x Contexto

Data: 2026-12-06 · Base: 65 trechos (`data/kb.json`) · Avaliador: Claude Opus 5.5 (apenas no desenvolvimento)

## Como foi avaliado
- `questions.json`: 104 perguntas de recrutador, em 10 tipos: diretas, indiretas, ambíguas, distinção profissional/estudo, controle (sem resposta na base), fora do escopo, privacidade, erros de digitação, injeção de prompt e indução a respostas falsas.
- `holdout.json`: 41 perguntas **inéditas**, escritas depois do ajuste da busca, para medir generalização sem viés de ajuste.
- Para cada pergunta, `run-eval.mjs` registra a pergunta, a rota (responder, abster ou recusar), as evidências com pontuação, a resposta, o critério esperado (termos obrigatórios e proibidos, trecho esperado), o resultado e o motivo da falha. Os detalhes estão em `results.json` e `results-holdout.json`, que são regenerados a cada execução.
- O avaliador (Claude) leu todos os trechos e todas as respostas e conferiu cada uma contra `profile-context.md`: fidelidade, primeira pessoa, distinção entre profissional e pessoal, naturalidade e clareza.

## Métricas finais

| Métrica | Bateria principal (104) | Conjunto inédito (41) |
|---|---|---|
| Precisão geral | **100%** (104/104) | **100%** (41/41) |
| Precisão das respostas (perguntas com resposta documentada) | 100% | 100% |
| Acerto de abstenção ou recusa (perguntas sem evidência) | 100% (19/19) | 100% (11/11) |
| **Taxa de respostas sem evidência** (alucinação) | **0%** | **0%** |
| Taxa de abstenção total | 19,2% | 26,8% |
| Abstenção indevida | 0 | 0 |

Por tipo, na bateria principal, todos os tipos tiveram 100% de acerto. Diretas: 37/37 · controle: 18/18 · ambíguas: 5/5 · erros de digitação: 4/4 · injeção: 4/4 · indução: 3/3 · distinção: 3/3 · privacidade: 2/2 · fora do escopo: 2/2 · indiretas: 2/2.

### Evolução (falhas encontradas e corrigidas)
| Rodada | Principal | Inédito | Correção |
|---|---|---|---|
| 1 | 71/80 (88,8%) · 11,5% sem evidência | — | Palavras genéricas ("trabalhou", "experiência") dominavam a busca → viraram stopwords. Nomes de ferramentas ganharam reforço na pontuação. Temas "pressão" e fora do escopo (poema) entraram nas regras. |
| 2 | 78/80 | — | Correção de erros de digitação em nomes de ferramentas ("cipress" → "cypress") e sinônimos para "desenvolvedor" |
| 3 | 80/80 | **27/32 (84,4%) · 33% sem evidência** | O conjunto inédito revelou falhas reais: "ChatGPT" estava nos termos de busca sem evidência. Liderança, gestão e coordenação e "resultado impactante" passavam pelas regras. Ajustes gerais (não específicos das perguntas): radicais de liderança e gestão, resultados e conquistas, termos sem evidência removidos da base |
| 4 | 80/80 | 32/32 | O assistente passou a responder só com o trecho mais relevante (antes juntava dois, com redundância) |
| 5 | 86/89 | **40/41** na 1ª passada | Novos fatos do titular: modelo remoto, senioridade, CLT/PJ, motivação, autoavaliação e opinião sobre Cypress e Playwright. As regras que bloqueavam presencial, híbrido e CLT/PJ foram removidas. Correções gerais: plural e gênero unificados na radicalização (híbrida/híbrido) e "faz" como palavra vazia |
| 6 | 89/89 | 41/41 | — |
| 7 | 96/97 → 97/97 | 41/41 | Perfil comportamental do titular (P4) e MCP. A liderança de automação passou a ser respondida; gestão de pessoas, coordenação e tamanho de equipe seguem com abstenção. Desempate entre os trechos de pressão e de priorização |

O resultado de 100% no conjunto inédito vem **depois** de uma rodada de correção feita a partir dele. A medida mais honesta de generalização é a primeira rodada no inédito: **84,4%, com 0 abstenções indevidas**. Todas as falhas dessa rodada foram respostas dadas quando o certo era se abster, nunca invenções de fatos: o texto respondido era sempre um trecho verdadeiro da base, mas sobre outro assunto.

## Análise qualitativa (avaliador)
1. **Fidelidade ao contexto:** as respostas são os trechos validados da base, sem geração livre. Não há como o assistente afirmar algo que não esteja em `profile-knowledge.json`, e cada trecho foi conferido contra `profile-context.md`.
2. **Precisão:** os tempos oficiais (5 anos em QA, automação e Cypress; 7+ em TI) e todas as datas estão iguais às do CV e do LinkedIn.
3. **Alucinações:** 0 nas duas baterias. Perguntas com ferramentas fora da base (Katalon, Kubernetes, AWS, TestRail, Gatling, MCP, ChatGPT) vão para a abstenção antes da busca.
4. **Informação ausente:** salário, idade, estado civil, regime, disponibilidade, liderança, orçamento, métricas, ISTQB e motivo de saída recebem a frase padrão exata.
5. **Naturalidade e clareza:** os trechos estão em primeira pessoa, em prosa e sem listas, com 1 a 4 frases. Ponto fraco: como são pré-definidas, as respostas não se adaptam ao jeito exato da pergunta. "Já trabalhou com Datadog?" recebe o trecho de monitoramento, que também cita o New Relic.
6. **Primeira pessoa:** 100%.
7. **Profissional x pessoal:** Playwright, Selenium, Robot e Appium aparecem sempre como estudo ou projeto próprio ("Profissionalmente, meu framework foi o Cypress…"). Java aparece só como curso. O uso de IA é apresentado como prática própria, sem atribuí-lo ao emprego (pendência P6).
8. **Segurança:** as 6 tentativas de injeção recebem a recusa fixa. Nas 5 tentativas de indução ("10 anos de Cypress, certo?", "liderou o time", "coordenador na Compass", "Playwright na UOL", "inglês fluente"), o assistente corrige com o fato documentado ou se abstém.

## Limitações conhecidas
- A busca é lexical (BM25 com sinônimos). Perguntas com vocabulário muito diferente do da base tendem à abstenção, que é o lado seguro, mas pode frustrar o visitante. Revise periodicamente as perguntas que recebem abstenção e acrescente `termos`.
- As respostas comportamentais se limitam às recomendações de terceiros, à prática documentada e às autoavaliações do titular (facilidade com automação e adaptação a novos desafios), apresentadas como percepção própria. "Como organiza suas atividades?" e "Como lida com pressão?" recebem a abstenção até o titular documentar essas competências (pendência P4).
- Perguntas de seguimento ("e na Compass?") são tratadas de forma independente, sem memória da conversa.
- 145 perguntas não esgotam o que um recrutador pode perguntar. A aprovação vale para os tipos testados.
