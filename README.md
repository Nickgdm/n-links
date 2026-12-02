# N-Link

Gerador local de links de afiliados e ofertas prontas para compartilhar da Amazon Brasil. Feito com HTML, CSS e JavaScript, sem backend e sem banco de dados.

## Funcionalidades

- Configuração de um único Tracking ID pela engrenagem flutuante.
- Conversão de links individuais da Amazon Brasil com `/dp/`, `/gp/product/` ou `/gp/aw/d/`.
- Identificação do ASIN e inclusão da tag configurada.
- Formulário manual para nome, imagem, preço anterior, preço atual, cupom e detalhes adicionais da oferta.
- Cálculo automático do percentual de desconto quando o preço anterior é maior que o atual.
- Montagem de publicação pronta para grupos, com link de afiliado, aviso de alteração de preço/disponibilidade, identificação de afiliado e assinatura `🩵 Amazon`.
- Cópia do texto da oferta ou somente do link de afiliado.
- Geração e download de QR Code PNG contendo o link de afiliado.
- Conversão de links em lote preservada como recurso complementar.
- Histórico local com opção de copiar e excluir.
- Tema claro/escuro.
- PWA instalável e cache offline da interface após a primeira visita online.

## Como usar

1. Abra a aplicação.
2. Clique na engrenagem flutuante e configure seu Tracking ID.
3. Cole um link de produto da Amazon Brasil e clique em **Gerar link de afiliado**.
4. Preencha o nome do produto e o preço atual. Informe o preço anterior se houver um preço de referência válido.
5. Selecione uma imagem do produto no dispositivo (opcional), adicione cupom ou informações complementares, se desejar.
6. Clique em **Montar oferta**.
7. Copie a publicação, copie somente o link ou gere/baixe o QR Code PNG.

A imagem selecionada é usada apenas na prévia da sessão e não é incluída no texto copiado. Para publicar em grupos, anexe a imagem separadamente junto com o texto copiado. A imagem não é enviada a nenhum servidor nem salva no histórico.

## Publicar no GitHub Pages

1. Extraia o ZIP.
2. Crie um repositório no GitHub (público ou privado, conforme sua preferência).
3. Envie **o conteúdo desta pasta** para a raiz do repositório. `index.html` deve ficar na raiz.
4. Abra **Settings → Pages**.
5. Em **Build and deployment**, escolha **Deploy from a branch**.
6. Selecione a branch principal (por exemplo, `main`) e a pasta `/(root)`, depois salve.
7. Aguarde a publicação e abra o endereço fornecido pelo GitHub Pages.

O site publicado será publicamente acessível a quem conhecer o endereço, mesmo se o repositório for privado. Não há autenticação.

## Tracking ID e armazenamento

- A tag é configurada na engrenagem e salva no `localStorage` do navegador.
- Use apenas o Tracking ID da sua própria conta de Associado.
- Cada navegador/dispositivo precisa ser configurado separadamente.
- Tema e histórico também ficam no navegador local.
- Não há sincronização entre dispositivos.

## QR Code

O QR Code é gerado no próprio navegador a partir do link de afiliado final e exportado como PNG. A biblioteca QRCode.js é carregada pelo CDNJS, portanto é necessária conexão com a internet para carregar essa biblioteca e gerar o QR Code. As demais funções principais não dependem desse serviço externo.

## Regras e limitações

- Domínios aceitos: `amazon.com.br` e `www.amazon.com.br`.
- O ASIN deve estar explícito em um dos três formatos suportados.
- Links curtos `amzn.to`, links de outras lojas, páginas sem ASIN e URLs que já tenham outra tag são recusados.
- A aplicação não consulta a Amazon, não busca nome, imagem, preço ou disponibilidade automaticamente e não verifica se a tag pertence a uma conta ativa.
- Nome, imagem e preços são informados manualmente pelo usuário. Confira a exatidão e a atualidade dos dados antes de publicar. Não anuncie descontos que não estejam efetivamente disponíveis.
- A imagem selecionada não é copiada junto com o texto da publicação; ela deve ser anexada separadamente ao post.
- O QR Code representa apenas o link de afiliado, não a imagem ou o texto completo da oferta.
- A conversão de uma URL não garante atribuição de comissão, elegibilidade do produto ou conformidade com as políticas do Programa de Associados. Confira as políticas vigentes da Amazon, inclusive regras para exibição de preços, imagens e identificação de links de afiliados.

## Instalar como aplicativo

- **Android (Chrome):** abra a página publicada, toque no menu e escolha **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone/iPad (Safari):** abra a página, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.
- **Desktop:** use o ícone de instalação do navegador, quando disponível.

O cache offline cobre a interface principal. A biblioteca externa de QR Code exige conexão com a internet.

## Testes

Com Node.js instalado, execute na raiz do projeto:

```bash
node tests/conversion.test.js
```

Os testes cobrem extração de ASIN, domínios, URLs inválidas, Tracking ID, parâmetros, tags conflitantes, conversão em lote, parsing/formatação de moeda, cálculo de desconto, texto da oferta, aviso de preço/disponibilidade, identificação de afiliado e assinatura final.
