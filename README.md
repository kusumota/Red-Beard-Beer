# Red Beard Beer

Programa local para criar receitas e planejar brassagens, com interface em português.

**Abrir:** dê dois cliques em `Red Beard Beer.exe`. Não há servidor nem Node.js: a janela usa o WebView2, que já vem no Windows 11.
Na primeira vez, clique em **Importar meus dados** para trazer receitas e ingredientes de `Documentos\BeerSmith3`. A importação só lê esses arquivos.
Os dados ficam em `dados\` (com cópia `.bak` da versão anterior). Para fazer backup, copie essa pasta; ela não vai para o Git.

## No iPhone

A mesma interface funciona no Safari: abra o endereço publicado pelo GitHub Pages, toque em **Compartilhar → Adicionar à Tela de Início** e use como um app, até sem internet.
Tudo fica guardado só no aparelho. Para levar as receitas do computador, use *Opções → Salvar Cópia de Tudo* e abra o arquivo no iPhone, em *Opções → Abrir Arquivo*; isso **substitui** o que estiver lá. Faça o mesmo no sentido contrário para guardar uma cópia. Não há sincronização automática.

A publicação é feita por `.github/workflows/iphone.yml` a cada envio à branch `main` (em *Settings → Pages*, a origem precisa ser **GitHub Actions**). A cada versão, atualize também `VERSAO` em `public/sw.js`; os testes conferem.

## Desenvolver

| Pasta | Conteúdo |
|---|---|
| `public\` | interface e cálculos (HTML, CSS e JavaScript). Edite, salve e aperte **F5** na janela; **F12** abre as ferramentas |
| `programa\` | janela em C# que mostra a interface e grava os arquivos. Se mudar, rode `montar.cmd` |
| `lib\` | bibliotecas do WebView2, da Microsoft |
| `instalador\` | `powershell -ExecutionPolicy Bypass -File instalador\montar.ps1` gera `instalador\dist\Instalar Red Beard Beer.exe` |
| `test\` | testes dos cálculos: `node --test` (opcional; só aqui o Node.js é usado) |

Depois de clonar, rode `montar.cmd` uma vez para gerar o `Red Beard Beer.exe`. O compilador já vem no Windows.
O instalador usa `C:\Program Files\Red Beard Beer` por padrão (o Windows pede autorização) e aceita outra pasta. No programa instalado, as receitas ficam em `%APPDATA%\Red Beard Beer\dados`.

## Recursos

**Guias:** receitas, itens de cadastro e *Opções* abrem em guias no topo e continuam abertos ao mudar de tela, cada um com o próprio rascunho. Feche no ✕ ou com o botão do meio do mouse.

**Salvar:** nas guias, as alterações só são gravadas no botão **Salvar** (ou Ctrl+S). Ao fechar a guia ou o programa com algo pendente, ele pergunta. Na lista de receitas, cada ação confirmada é gravada na hora.

**Abas de receitas:** crie abas em *Receitas* e arraste as receitas até elas, ou use **Mover**. As pastas do BeerSmith viram abas na importação. Excluir uma aba não apaga receitas.

**Equipamento, mostura e carbonatação da receita:** o disquete ao lado de cada um o guarda no cadastro. Fica destacado quando ainda não está lá, como em receitas importadas. Na mostura, a água das etapas não conta como diferença, pois acompanha os grãos.

**Água de Brassagem:** botão no topo da receita. Calcula água de mostura, lavagem e total e grava o resultado nas anotações. O bloco nas anotações se atualiza quando a receita muda; apague-o para parar.

## Como foi feito

Nenhum código do BeerSmith foi descompilado (a licença dele proíbe) nem copiado. O REA foi usado apenas para ler a tabela de importações do executável.
As fórmulas são públicas; as constantes foram ajustadas comparando com os resultados gravados nas receitas do próprio usuário. `node --test` refaz a comparação.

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
