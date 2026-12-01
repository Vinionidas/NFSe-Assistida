# NFS-e Assistida

Extensão do Chrome que **preenche** as notas de serviço (NFS-e) no Emissor Nacional (`nfse.gov.br/EmissorNacional`) e **para antes de emitir**. Você confere a tela de revisão e emite você mesmo.

> **Não oficial.** Projeto independente, sem vínculo com o Governo Federal, a Receita Federal ou o Portal NFS-e. Use por sua conta e risco e **confira sempre a nota antes de emitir**.

## O que faz

- Preenche as 3 etapas (Pessoas, Serviço e Valores) e avança até a tela de revisão. **Nunca clica em "Emitir NFS-e".**
- Uma nota ou um lote: data de competência e valor por nota, com descrição própria opcional. Dá para duplicar notas, adicionar várias e colar do Excel (data, valor, descrição).
- Tomador por CNPJ/CPF ou "tomador não informado" (NI).
- Perfil salvo por empresa: código de tributação, NBS, descrição padrão, regime de apuração, código complementar municipal, alíquota do Simples e retenção do ISSQN.
- Histórico das notas concluídas, com botão **Repetir**.
- Painel lateral para configurar e acompanhar o lote, e um painel flutuante dentro do portal.

## Instalar (modo desenvolvedor)

1. Baixe ou clone este repositório numa pasta fixa (não apague depois).
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta do projeto.
4. Se usar janela anônima, abra os detalhes da extensão e ative **Permitir no modo anônimo**.

## Usar

1. Entre no Emissor Nacional na empresa que vai emitir.
2. Clique no ícone da extensão (abre o painel lateral).
3. Informe tomador, código de tributação (ex.: `10.01.02`), NBS (9 dígitos) e descrição. Os dados ficam salvos por empresa.
4. Informe as notas (data e valor). Em **Opções avançadas** ficam regime, código complementar municipal, retenção e alíquota do Simples.
5. **Conferir e iniciar**, e confirme. A extensão preenche e para na revisão.
6. Confira, emita no portal e volte ao painel para ir à próxima nota.

## Privacidade

- Tudo fica no seu navegador (`chrome.storage.local`): perfis por empresa e histórico. **Nenhum dado é enviado a servidor algum**, e não há telemetria.
- A extensão só atua em `https://www.nfse.gov.br/EmissorNacional/*`.
- A logo do painel é carregada do próprio portal; este repositório não distribui a marca.
- A extensão não lê nem guarda senhas ou certificados.

## Limitações conhecidas

- Depende do layout do portal. Se ele mudar, a extensão para e mostra em qual etapa.
- Cada município tem regras próprias. Testado em poucos municípios e com o fluxo de **Simples Nacional**; campos que a extensão não conhece aparecem como "Campo obrigatório" no portal, e a extensão avisa quando sobra pergunta de Sim/Não sem resposta.
- Retenção do ISSQN pelo intermediário e dedução/redução da base de cálculo não são suportadas (a extensão responde "Não" na dedução/redução).
- Emissão por CPF (pessoa física) depende de o município habilitar o cadastro.

## Contribuir

Issues e pull requests são bem-vindos. Ao relatar um problema, **não inclua CNPJ, CPF, nomes de clientes ou prints com dados reais**: apague ou cubra esses dados antes de postar.

## Licença

[MIT](LICENSE)
