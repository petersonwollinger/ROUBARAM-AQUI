# Roubaro Aqui

Mapa colaborativo contra roubos e assaltos: a comunidade registra, visualiza e acompanha ocorrências de segurança pública.

- Registro de **roubo de veículo**, **assalto / abordagem** e **furto**, com local no mapa, data/hora, dados do veículo, foto e observações
- **Mapa de pontos** e **mapa de calor**
- Estatísticas (registros, em aberto, recuperados), filtros (tipo, cidade, período, status) e busca por cidade, placa ou modelo
- **Denúncia** de registros (falso, dados incorretos, localização errada, duplicado, ofensivo, spam, outro). Com 3 denúncias de pessoas diferentes o registro é ocultado até a moderação
- Tema **claro** e **escuro**; layout adaptado para **celular**
- Quem cria um registro pode **marcar como recuperado** e **excluir** (o navegador guarda uma chave de dono)

**Tecnologias:** Node.js 20+, Express, PostgreSQL, Leaflet (HTML/CSS/JS puro, sem build).

---

## Estrutura do projeto

```
roubaro-aqui/
├── server/                    # Back-end (API + servidor)
│   ├── index.js               # Inicia o Express, segurança, rotas e arquivos estáticos
│   ├── config.js              # Lê as variáveis de ambiente
│   ├── db/
│   │   ├── schema.sql         # Tabelas (occurrences, reports)
│   │   ├── pool.js            # Conexão com o Postgres
│   │   ├── migrate.js         # Cria/atualiza as tabelas (roda sozinho ao iniciar)
│   │   └── seed.js            # Dados de exemplo
│   ├── routes/
│   │   ├── occurrences.js     # Listar, detalhar, criar, recuperar, excluir, foto, stats, cidades
│   │   ├── reports.js         # Denúncias
│   │   └── admin.js           # Moderação (protegida por token)
│   ├── middleware/security.js # Limite de requisições, hash, chave de dono
│   └── utils/                 # Validação e serialização
├── public/                    # Front-end (servido pelo Express)
│   ├── index.html
│   ├── css/                   # tokens (temas), base, layout, componentes, mapa, responsivo
│   └── js/
│       ├── main.js            # Ponto de entrada
│       ├── api.js             # Chamadas à API
│       ├── state.js           # Estado global
│       ├── config.js          # Constantes (tipos, motivos, mapas)
│       ├── storage.js         # Tema e chaves de dono (localStorage)
│       ├── map/mapView.js     # Mapa principal (Leaflet)
│       ├── services/          # Geocodificação e compressão de foto
│       ├── ui/                # Filtros, lista, detalhes, formulários, modal, tema, toast
│       └── utils/             # DOM seguro, formatação, helpers
├── .env.example
├── docker-compose.yml         # Postgres local (opcional)
└── render.yaml                # Deploy automático no Render
```

---

## Rodar na sua máquina

Pré-requisitos: **Node.js 20+** e um **PostgreSQL** (local ou na nuvem).

```bash
# 1. instalar dependências
npm install

# 2. configurar o ambiente
cp .env.example .env            # no Windows (cmd): copy .env.example .env
# edite o .env e ajuste DATABASE_URL

# 3. (opcional) subir um Postgres local com Docker
docker compose up -d

# 4. (opcional) inserir 64 ocorrências de exemplo
npm run db:seed

# 5. iniciar
npm start                       # ou: npm run dev (reinicia ao salvar)
```

Abra **http://localhost:3000**. As tabelas são criadas automaticamente na primeira execução.

| Comando | O que faz |
|---|---|
| `npm start` | Inicia o servidor |
| `npm run dev` | Inicia com reinício automático |
| `npm run db:migrate` | Cria/atualiza as tabelas |
| `npm run db:seed` | Insere dados de exemplo (só se a tabela estiver vazia) |
| `npm run db:reset` | Apaga tudo e recria os exemplos |

---

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/occurrences?type=&city=&period=&status=&q=` | Lista com filtros (`city` no formato `Cidade\|UF`; `period`: `24h`, `7d`, `30d`, `90d`, `365d`; `status`: `open`, `recovered`) |
| GET | `/api/occurrences/stats` | Contadores gerais |
| GET | `/api/occurrences/cities` | Cidades com registros |
| GET | `/api/occurrences/:id` | Detalhes completos |
| GET | `/api/occurrences/:id/photo` | Foto do veículo |
| POST | `/api/occurrences` | Cria (devolve `editToken` do dono) |
| PATCH | `/api/occurrences/:id/recovered` | Marca/desmarca recuperado (header `X-Edit-Token`) |
| DELETE | `/api/occurrences/:id` | Exclui (header `X-Edit-Token`) |
| POST | `/api/occurrences/:id/reports` | Denuncia um registro |
| GET | `/api/admin/reported` | Lista denunciados (header `X-Admin-Token`) |
| POST | `/api/admin/occurrences/:id/restore` | Reexibe um registro oculto (header `X-Admin-Token`) |
| GET | `/api/health` | Verifica servidor e banco |

---

## Enviar para o GitHub

```bash
git init
git add .
git commit -m "feat: versão inicial do Roubaro Aqui"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/roubaro-aqui.git
git push -u origin main
```

Crie antes o repositório vazio em github.com/new (sem README). Nos commits seguintes:

```bash
git add .
git commit -m "descrição do que mudou"
git push
```

O `.gitignore` já impede que `node_modules` e o `.env` (senhas) sejam enviados.

---

## Colocar online (Render)

O GitHub guarda o código; quem executa o site e o banco é o **Render**, que publica automaticamente a cada `git push`. (O GitHub Pages só hospeda sites estáticos, sem servidor nem banco, por isso não serve para este projeto.)

1. Crie uma conta em [render.com](https://render.com) e conecte ao GitHub.
2. **New → Blueprint** → escolha o repositório `roubaro-aqui`. O arquivo `render.yaml` cria o site e o banco Postgres.
3. Confirme e aguarde o build. Você recebe uma URL `https://roubaro-aqui.onrender.com`.
4. (Opcional) Para popular com dados de exemplo: no painel do serviço abra **Shell** e rode `npm run db:seed`.

Atenção ao plano gratuito do Render ([documentação](https://render.com/docs/free)):

- O site "dorme" após 15 min sem acesso e leva cerca de 1 minuto para acordar. **Abra a URL pouco antes da apresentação.**
- O banco gratuito **expira 30 dias após a criação** (com 14 dias de carência). Para algo permanente, use um plano pago ou outro Postgres gratuito (Neon, Supabase): basta colocar a URL deles em `DATABASE_URL` e `DATABASE_SSL=true`.

### Moderação

Defina `ADMIN_TOKEN` (o `render.yaml` já gera um valor). Para ver os registros denunciados:

```bash
curl -H "X-Admin-Token: SEU_TOKEN" https://SEU-SITE.onrender.com/api/admin/reported
curl -X POST -H "X-Admin-Token: SEU_TOKEN" https://SEU-SITE.onrender.com/api/admin/occurrences/ID/restore
```

---

## Privacidade e boas práticas

- Nome da vítima e telefone ficam **públicos** nos detalhes. O formulário avisa isso; avalie, com seu professor/orientador, se esses campos devem existir (LGPD).
- Denúncias são anônimas (guarda-se apenas um hash do IP) e uma pessoa não consegue ocultar um registro sozinha.
- Há limite de requisições por IP e validação de todos os campos no servidor.
- O mapa usa tiles do OpenStreetMap/CARTO e o Nominatim para buscar endereços: respeite as políticas de uso se o tráfego crescer.

# Roubaram Aqui

Mapa colaborativo contra roubos e assaltos: a comunidade registra, visualiza e acompanha ocorrências de segurança pública.

- Registro de **roubo de veículo**, **assalto / abordagem** e **furto**, com local no mapa, data/hora, dados do veículo, foto e observações
- **Mapa de pontos** e **mapa de calor**
- Estatísticas (registros, em aberto, recuperados), filtros (tipo, cidade, período, status) e busca por cidade, placa ou modelo
- **Denúncia** de registros (falso, dados incorretos, localização errada, duplicado, ofensivo, spam, outro). Com 3 denúncias de pessoas diferentes o registro é ocultado até a moderação
- Tema **claro** e **escuro**; layout adaptado para **celular**
- Quem cria um registro pode **marcar como recuperado** e **excluir** (o navegador guarda uma chave de dono)

**Tecnologias:** Node.js 20+, Express, PostgreSQL, Leaflet (HTML/CSS/JS puro, sem build).

---

## Estrutura do projeto

```
roubaro-aqui/
├── server/                    # Back-end (API + servidor)
│   ├── index.js               # Inicia o Express, segurança, rotas e arquivos estáticos
│   ├── config.js              # Lê as variáveis de ambiente
│   ├── db/
│   │   ├── schema.sql         # Tabelas (occurrences, reports)
│   │   ├── pool.js            # Conexão com o Postgres
│   │   ├── migrate.js         # Cria/atualiza as tabelas (roda sozinho ao iniciar)
│   │   └── seed.js            # Dados de exemplo
│   ├── routes/
│   │   ├── occurrences.js     # Listar, detalhar, criar, recuperar, excluir, foto, stats, cidades
│   │   ├── reports.js         # Denúncias
│   │   └── admin.js           # Moderação (protegida por token)
│   ├── middleware/security.js # Limite de requisições, hash, chave de dono
│   └── utils/                 # Validação e serialização
├── public/                    # Front-end (servido pelo Express)
│   ├── index.html
│   ├── css/                   # tokens (temas), base, layout, componentes, mapa, responsivo
│   └── js/
│       ├── main.js            # Ponto de entrada
│       ├── api.js             # Chamadas à API
│       ├── state.js           # Estado global
│       ├── config.js          # Constantes (tipos, motivos, mapas)
│       ├── storage.js         # Tema e chaves de dono (localStorage)
│       ├── map/mapView.js     # Mapa principal (Leaflet)
│       ├── services/          # Geocodificação e compressão de foto
│       ├── ui/                # Filtros, lista, detalhes, formulários, modal, tema, toast
│       └── utils/             # DOM seguro, formatação, helpers
├── .env.example
├── docker-compose.yml         # Postgres local (opcional)
└── render.yaml                # Deploy automático no Render
```

---

## Rodar na sua máquina

Pré-requisitos: **Node.js 20+** e um **PostgreSQL** (local ou na nuvem).

```bash
# 1. instalar dependências
npm install

# 2. configurar o ambiente
cp .env.example .env            # no Windows (cmd): copy .env.example .env
# edite o .env e ajuste DATABASE_URL

# 3. (opcional) subir um Postgres local com Docker
docker compose up -d

# 4. (opcional) inserir 64 ocorrências de exemplo
npm run db:seed

# 5. iniciar
npm start                       # ou: npm run dev (reinicia ao salvar)
```

Abra **http://localhost:3000**. As tabelas são criadas automaticamente na primeira execução.

| Comando | O que faz |
|---|---|
| `npm start` | Inicia o servidor |
| `npm run dev` | Inicia com reinício automático |
| `npm run db:migrate` | Cria/atualiza as tabelas |
| `npm run db:seed` | Insere dados de exemplo (só se a tabela estiver vazia) |
| `npm run db:reset` | Apaga tudo e recria os exemplos |

---

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/occurrences?type=&city=&period=&status=&q=` | Lista com filtros (`city` no formato `Cidade\|UF`; `period`: `24h`, `7d`, `30d`, `90d`, `365d`; `status`: `open`, `recovered`) |
| GET | `/api/occurrences/stats` | Contadores gerais |
| GET | `/api/occurrences/cities` | Cidades com registros |
| GET | `/api/occurrences/:id` | Detalhes completos |
| GET | `/api/occurrences/:id/photo` | Foto do veículo |
| POST | `/api/occurrences` | Cria (devolve `editToken` do dono) |
| PATCH | `/api/occurrences/:id/recovered` | Marca/desmarca recuperado (header `X-Edit-Token`) |
| DELETE | `/api/occurrences/:id` | Exclui (header `X-Edit-Token`) |
| POST | `/api/occurrences/:id/reports` | Denuncia um registro |
| GET | `/api/admin/reported` | Lista denunciados (header `X-Admin-Token`) |
| POST | `/api/admin/occurrences/:id/restore` | Reexibe um registro oculto (header `X-Admin-Token`) |
| GET | `/api/health` | Verifica servidor e banco |

---

## Enviar para o GitHub

```bash
git init
git add .
git commit -m "feat: versão inicial do Roubaro Aqui"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/roubaro-aqui.git
git push -u origin main
```

Crie antes o repositório vazio em github.com/new (sem README). Nos commits seguintes:

```bash
git add .
git commit -m "descrição do que mudou"
git push
```

O `.gitignore` já impede que `node_modules` e o `.env` (senhas) sejam enviados.

---

## Colocar online (Render)

O GitHub guarda o código; quem executa o site e o banco é o **Render**, que publica automaticamente a cada `git push`. (O GitHub Pages só hospeda sites estáticos, sem servidor nem banco, por isso não serve para este projeto.)

1. Crie uma conta em [render.com](https://render.com) e conecte ao GitHub.
2. **New → Blueprint** → escolha o repositório `roubaro-aqui`. O arquivo `render.yaml` cria o site e o banco Postgres.
3. Confirme e aguarde o build. Você recebe uma URL `https://roubaro-aqui.onrender.com`.
4. (Opcional) Para popular com dados de exemplo: no painel do serviço abra **Shell** e rode `npm run db:seed`.

Atenção ao plano gratuito do Render ([documentação](https://render.com/docs/free)):

- O site "dorme" após 15 min sem acesso e leva cerca de 1 minuto para acordar. **Abra a URL pouco antes da apresentação.**
- O banco gratuito **expira 30 dias após a criação** (com 14 dias de carência). Para algo permanente, use um plano pago ou outro Postgres gratuito (Neon, Supabase): basta colocar a URL deles em `DATABASE_URL` e `DATABASE_SSL=true`.

### Moderação

Defina `ADMIN_TOKEN` (o `render.yaml` já gera um valor). Para ver os registros denunciados:

```bash
curl -H "X-Admin-Token: SEU_TOKEN" https://SEU-SITE.onrender.com/api/admin/reported
curl -X POST -H "X-Admin-Token: SEU_TOKEN" https://SEU-SITE.onrender.com/api/admin/occurrences/ID/restore
```

---

## Privacidade e boas práticas

- Nome da vítima e telefone ficam **públicos** nos detalhes. O formulário avisa isso; avalie, com seu professor/orientador, se esses campos devem existir (LGPD).
- Denúncias são anônimas (guarda-se apenas um hash do IP) e uma pessoa não consegue ocultar um registro sozinha.
- Há limite de requisições por IP e validação de todos os campos no servidor.
- O mapa usa tiles do OpenStreetMap/CARTO e o Nominatim para buscar endereços: respeite as políticas de uso se o tráfego crescer.
