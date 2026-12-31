# Red Beard Beer

Programa local para criar receitas e planejar brassagens, com interface em português.

**Abrir:** dê dois cliques em `iniciar.cmd` (precisa do Node.js 18+; nada mais é instalado).
Na primeira vez, clique em **Importar meus dados** para trazer receitas e ingredientes de `Documentos\BeerSmith3`. A importação só lê esses arquivos.
Os dados ficam em `dados\` (com cópia `.bak` da versão anterior). Para fazer backup, copie essa pasta; ela não vai para o Git.

**Abas de receitas:** crie abas em *Receitas* e arraste as receitas até elas, ou use **Mover**. As pastas do BeerSmith viram abas na importação. Excluir uma aba não apaga receitas.

**Água de Brassagem:** botão no topo da receita. Calcula água de mostura, lavagem e total e grava o resultado nas anotações. O bloco nas anotações se atualiza quando a receita muda; apague-o para parar.

## Como foi feito

Nenhum código do BeerSmith foi descompilado (a licença dele proíbe) nem copiado. O REA foi usado apenas para ler a tabela de importações do executável.
As fórmulas são públicas; as constantes foram ajustadas comparando com os resultados gravados nas receitas do próprio usuário. `npm test` refaz a comparação.

| Cálculo | Base | Situação |
|---|---|---|
| IBU (Tinseth), incl. pellet, primeiro mosto, whirlpool e altitude | Tinseth + curva de Malowicki | Conferido: 65 adições ≤ 0,1 % (ou 0,02 IBU); 1 com extrato tardio, 0,8 % |
| Água de mostura, lavagem, total e volume de fervura | cálculo enviado pelo usuário (C++) | Igual ao código dele; difere um pouco do BeerSmith e não inclui perda na tina |
| Temperatura da água de infusão | balanço de calor | Conferido: 25 etapas ≤ 0,02 °C |
| OG | 46 pontos·gal/lb | Conferida indiretamente, pelo IBU |
| FG, álcool, cor (Morey), carbonatação, lavagem | fórmulas publicadas e opções documentadas | Não comparado tela a tela |
| pH da mostura, starter, ajuste de água, Rager, Garetz | modelos publicados simplificados | Estimativa; pode diferir do BeerSmith |

O acréscimo de IBU do whirlpool em lúpulos de fervura foi ajustado com tempos de 10, 15, 20 e 30 min. Fora desses pontos é interpolação.

## Não incluído

Nuvem, calendário, cronômetro, relatórios personalizados, sulfito, backsweeten, nutrientes de hidromel e exportação para `.bsmx`.
