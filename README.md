# Formigueiro — Corte Vivo em Terra Roxa

Visualização 3D autônoma em Three.js e Vite de um formigueiro em corte estratigráfico brasileiro.

## Como funciona

- O formigueiro inicia com **2 formigas conscientes ativas** (**Dona Amália** e uma operária pioneira), enquanto outras **38 formigas únicas** (**40 no total**) ficam preparadas na reserva — pertencentes à mesma espécie (variações sutis em mogno, cobre e âmbar + ponto identificador dorsal), com nome próprio, traços de personalidade e física individual.
- **Tempo natural em `1×` e autonomia total**: nenhuma formiga espera ordens. Cada uma decide por conta própria entre andar devagar, andar ou correr, e administra **fome**, **sede**, **força**, **esforço**, **cansaço**, **saúde** e **estresse** em tempo real.
- **Arquivos individuais de contexto**: cada fala, pensamento e decisão é gravado em ordem cronológica no arquivo próprio da formiga (persistido no `localStorage` e exportável em `.json`).
- **Mirá — a Deusa Formiga Onisciente**: completamente invisível tanto para as formigas quanto no cenário 3D. Pelo painel **Mirá**, você consulta mentes, alertas, clima e todos os arquivos individuais (`Oráculo` e `Arquivos`), e autoriza quando e quais formigas da reserva devem ser inseridas no contexto vivo.
- **Eventos periódicos coerentes**: alternância dia/noite e clima (sol, calor seco, vento com folhas, chuva forte) gerando desabamento de túneis com barragem de barro, infiltração contida na drenagem, bolor na manga, folha seca sobre o olheiro, formigas sem trilha e invasores articulados (besouro, aranha e lacraia).
- **Terreno vivo e modificável**: desabamentos derramam barro solto nas câmaras adjacentes (atrasando a passagem e turvando a drenagem quando chega à água); as formigas reabrem o túnel (deixando remendo de barro compactado), varrem o entulho para fora e erguem o monte/dique ao redor dos olheiros (reduzindo a infiltração da chuva). Folhas afastadas permanecem na encosta e o tráfego desgasta trilhas batidas mais rápidas e preferidas no caminho A*.
- **Balões colados nas formigas**: falas e pensamentos ignoram física de terreno e acompanham diretamente cada formiga, priorizando quem fala ou está selecionada.
- **Colônia viva 24/7 e compartilhada**: o motor de simulação roda no servidor e salva continuamente clima, terreno vivo, formigas, eventos e arquivos de Mirá. Mesmo sem ninguém online, o tempo continua correndo (catch-up automático ao voltar) e todos os visitantes acompanham exatamente o mesmo formigueiro ao vivo; assistir é aberto e intervenções (inserir formigas ou disparar eventos) pedem login com Google.
- **Três lentes**: **Natural** (corte em vidro de terrário), **Trilhas** (feromônios suaves alinhados ao piso) e **IV** (visão térmica). Interface responsiva para desktop e mobile com dock inferior e painéis sólidos.

## Executar localmente

```bash
npm install
npm run build
npm start
```

Ou em desenvolvimento (frontend + proxy `/api` para o servidor):

```bash
npm run dev
```

## Versão de produção

```bash
npm run build
npm start
```
