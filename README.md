<div align="center">

<img src="docs/banner.png" width="820" alt="API legada → servidor MCP → agente de IA">

# MCP em APIs legadas — projeto referência

**Sua API REST antiga vira ferramenta de agente de IA, com token, permissão e rate limit respeitados, sem que uma linha dela seja escrita para isso.**

[![CI](https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference/actions/workflows/ci.yml/badge.svg)](https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![MCP SDK](https://img.shields.io/badge/MCP_SDK-1.27-black)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)

[Servidor MCP](customers-mcp/) · [Agente LangChain](customers-agent/) · [API legada](nodejs-fastify-mongodb-crud/) · [Versão sem autenticação (v1.0.0)](../../tree/v1.0.0) · [Reportar bug](../../issues)

</div>

---

Toda empresa tem uma API que ninguém quer mexer: funciona, tem cliente em produção e qualquer mudança vira risco. E ela costuma estar **protegida**: exige token, separa quem lê de quem escreve e limita requisições por minuto.

Este repositório mostra como colocar essa API nas mãos de um agente de IA (Copilot, Claude, Cursor) sem tocar nela. Um servidor [MCP](https://modelcontextprotocol.io) fica na frente, traduz linguagem natural em chamadas HTTP autenticadas e transforma cada recusa da API em uma resposta que o agente entende.

```text
Você:   "Cadastra a Ana, telefone 11 99999-0000"

Agente com token de admin:
        create_customer → ✔ Cliente Ana criado (id 6650f1…)

Agente com token de member (só leitura):
        create_customer → ✖ Forbidden: insufficient permissions: the SERVICE_TOKEN
                            role cannot perform this operation (writes require the admin role)
        "Não tenho permissão para cadastrar clientes com este acesso; posso só consultar."
```

## O que tem aqui

| Pasta | O que é | Autor |
|---|---|---|
| [`nodejs-fastify-mongodb-crud/`](nodejs-fastify-mongodb-crud/) | **A API legada**: CRUD de clientes em Fastify + MongoDB, com JWT, papéis admin/member, service token e rate limit de 90 req/min. É o "sistema de produção". | [Erick Wendel](https://github.com/ErickWendel) · MIT |
| [`customers-mcp/`](customers-mcp/) | **O servidor MCP**: expõe a API como 5 tools, 1 resource e 1 prompt para qualquer agente compatível. | [Rafael de Andrade Siqueira](https://github.com/RafaelAndradeSiqueira) · ISC |
| [`customers-agent/`](customers-agent/) | **Um agente próprio** em LangChain + OpenRouter que consome o `customers-mcp` e o MCP de filesystem, via `POST /chat` ou terminal. | [Rafael de Andrade Siqueira](https://github.com/RafaelAndradeSiqueira) · ISC |

## Arquitetura

```mermaid
flowchart LR
    A[Agentes prontos<br/>Copilot · Claude · Cursor] -- MCP / stdio --> B[customers-mcp]
    G[customers-agent<br/>LangChain + OpenRouter] -- MCP / stdio --> B
    G -- MCP / stdio --> F[server-filesystem<br/>pasta data/]
    B -- HTTP REST<br/>Bearer SERVICE_TOKEN --> C[API legada<br/>Fastify · JWT · rate limit]
    C --> D[(MongoDB)]
```

O mesmo servidor MCP atende tanto agentes prontos quanto um agente escrito do zero. O modelo nunca vê o token: ele fica na variável de ambiente do processo MCP. Dentro do `customers-mcp`, cada camada tem uma responsabilidade só:

```text
mcp/            ← protocolo: tools, resources e prompts (o que o agente enxerga)
application/    ← regras de uso: busca parcial, update parcial
infrastructure/ ← adapter HTTP: token, status codes, timeout, formato de id do legado
domain/         ← schemas Zod compartilhados entre entrada, saída e validação
```

## O que este projeto ensina

- **O legado não muda, o adapter se adapta.** A API exige `name` e `phone` no `PUT`; a tool aceita só um deles e o serviço completa o outro com o valor atual. O legado devolve `id` num endpoint e `_id` no outro; o agente sempre recebe `_id`.
- **Quando o legado ganha segurança, só a borda muda.** A passagem da [v1.0.0](../../tree/v1.0.0) (sem auth) para a v2 mexeu no cliente HTTP, na configuração e nos testes. Nenhuma tool foi alterada.
- **Credencial é configuração, não código.** O MCP recebe o `SERVICE_TOKEN` por variável de ambiente e o envia como `Bearer` em toda chamada. Sem token, ele nem sobe.
- **Recusa vira resposta, não exceção.** 401, 403 e 429 chegam ao agente como `isError` com o motivo (token inválido, papel sem permissão de escrita, "tente em 60s"). O `DELETE` legado que nunca responde vira timeout de 10s, não travamento.
- **O papel do token define o que o agente pode fazer.** Um token de `member` dá ao agente acesso só de leitura, sem nenhuma regra extra no MCP: quem decide é a API.
- **Um MCP, vários consumidores.** O `customers-agent` usa as mesmas tools que o Copilot usa, combinadas com um segundo servidor MCP (filesystem), e testa o agente inteiro com um modelo roteirizado, sem gastar crédito de LLM.
- **Testes de ponta a ponta de verdade.** Os testes sobem o MCP como subprocesso, do jeito que um agente faria, e chamam a API real, inclusive estourando o rate limit.

## Rodando local

Requer **Docker** e **Node.js 24+**.

```bash
git clone https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference.git
cd mcp-legacy-api-reference/nodejs-fastify-mongodb-crud && docker compose up -d --wait
cd ../customers-mcp && npm install && cp .env.example .env && npm test
```

A API legada sobe em `http://localhost:9999/v1` e cada suíte de teste do MCP gera o próprio service token. Para usar o MCP com um agente:

```bash
npm run token   # imprime um service token novo
```

Passe o token como `SERVICE_TOKEN` para o seu cliente MCP, ou use o [agente deste repo](customers-agent/README.md), que só precisa de uma chave do OpenRouter a mais. O [`.vscode/mcp.json`](customers-mcp/.vscode/mcp.json) já pede o token num campo de senha; o passo a passo para VS Code, Claude Desktop, Claude Code e Inspector está no [README do customers-mcp](customers-mcp/README.md).

> [!WARNING]
> **As credenciais da API legada são de demonstração** e estão no código do curso: usuários `rafael`/`123123` e `erickwendel`/`123123` (admin) e `ananeri`/`1234` (member), `JWT_SECRET` e `adminSuperSecret` fixos. Os service tokens ficam em memória e morrem quando a API reinicia. Servem para estudar o fluxo, nunca para produção.

## Testes e CI

| Projeto | O que cobre | Quantidade |
|---|---|---|
| API legada | CRUD, login JWT, service token, RBAC, rate limit, health | 24 testes |
| customers-mcp | as 5 tools, busca e update parciais, erro do legado como `isError`, servidor sem token, 401, 403, 429, resource e prompt | 14 testes E2E |
| customers-agent | tools dos dois MCPs, cadeia `create_customer` → `write_file`, 403 devolvido ao modelo, retry do grafo, `POST /chat` com e sem chave | 10 testes |

O [GitHub Actions](.github/workflows/ci.yml) roda os três a cada push: sobe um MongoDB, testa a API isolada e depois testa o MCP e o agente contra a API rodando.

## Stack

- **API legada:** Node.js 20+ · Fastify 5 · MongoDB 7 · `@fastify/jwt` · `@fastify/rate-limit` · Docker Compose
- **Servidor MCP:** Node.js 24 (TypeScript nativo, sem build) · `@modelcontextprotocol/sdk` · Zod
- **Agente:** LangGraph `StateGraph` · LangChain `createAgent` · `@langchain/mcp-adapters` · OpenRouter · Fastify
- **Testes:** `node:test` nos três projetos · `fakeModel` do LangChain · GitHub Actions rodando o fluxo completo

## Versões

| Versão | Legado | MCP |
|---|---|---|
| [`v1.0.0`](../../tree/v1.0.0) | CRUD aberto, sem autenticação | Adapter HTTP, normalização de id, update parcial, timeout |
| `main` (v2) | + JWT, RBAC, service token, rate limit | + `SERVICE_TOKEN`, tradução de 401/403/429, `.env.example`, `npm run token`, agente LangChain consumindo o MCP |

## Créditos

A API legada é de [Erick Wendel](https://github.com/ErickWendel) ([repositório original](https://github.com/ErickWendel/nodejs-fastify-mongodb-crud)), na versão do módulo de segurança do curso, sob licença MIT. O servidor MCP foi construído na pós-graduação da UniPDS e evoluído aqui como projeto referência.

## Autor

**Rafael de Andrade Siqueira** · [GitHub](https://github.com/RafaelAndradeSiqueira)
