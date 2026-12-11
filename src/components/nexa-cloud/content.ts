/** Static copy for the Nexa Cloud replica page (/nexa-cloud). */
export const NC_WHATSAPP = "https://chat.whatsapp.com/EVdOAcdCyRlBQKfA0PkK9O?s=cl&p=a&iam=2";
export const NC_BASE_URL = "https://tokenspro.site/api/public";

export const NC_BENEFITS: { title: string; text: string }[] = [
  { title: "Uma chave. Várias possibilidades.", text: "Acesse os modelos incluídos no seu plano e escolha o que combina com cada projeto." },
  { title: "O ritmo do seu trabalho.", text: "Tokens sem prazo ou acesso por período. Você escolhe como quer começar." },
  { title: "Uma conexão mais simples.", text: "Acompanhe suas chaves e o consumo em um só lugar." },
  { title: "Do pagamento ao projeto.", text: "O PIX aprovado libera sua chave para usar no seu ambiente." },
  { title: "No seu ambiente, sem complicar.", text: "Trabalhe no seu computador, na pasta do seu projeto, com ferramentas compatíveis." },
  { title: "Sua chave, seu acesso.", text: "Acesso pessoal e individual, com suporte em português quando precisar." },
];

export const NC_STEPS: { title: string; text: string }[] = [
  { title: "Escolha seu plano", text: "Tokens ou período, no ritmo do seu projeto." },
  { title: "Faça seu pagamento", text: "Pague pelo PIX e aguarde a aprovação." },
  { title: "Copie sua chave", text: "Seu acesso fica disponível para consulta." },
  { title: "Abra as possibilidades", text: "Configure seu ambiente e comece a criar." },
];

export const NC_FAQS: [string, string][] = [
  ["Funciona com o meu projeto do Lovable?", "Sim. O Claude Code trabalha no repositório do projeto no seu computador e envia as alterações normalmente."],
  ["Preciso saber programar?", "Não. Você pode dar os comandos em português, explicando o que quer mudar no projeto."],
  ["Tem limite de tokens?", "Nos pacotes de tokens, o limite é o pacote comprado. Nos planos mensais, vale a franquia diária indicada no plano."],
  ["É o Claude Code oficial mesmo ou é um clone?", "É o Claude Code oficial da Anthropic, instalado pelo instalador oficial. Nós fornecemos o acesso por API."],
  ["Quando meu período começa e o que acontece quando acaba?", "O período começa na emissão da chave e não pausa. Ao terminar, a chave deixa de autenticar."],
  ["Meu código passa por vocês?", "As chamadas passam pela nossa ponte, que autentica a chave e repassa ao provedor."],
  ["Posso usar a chave em mais de um computador?", "A chave é individual e pode ser usada por uma pessoa."],
  ["E se der problema?", "Fale com o suporte. Se a chave não chegar ou não autenticar, a equipe resolve ou orienta o reembolso."],
];

export const NC_COMMANDS: Record<"win" | "unix", string[]> = {
  win: [
    `$env:ANTHROPIC_BASE_URL = "${NC_BASE_URL}"`,
    `$env:ANTHROPIC_AUTH_TOKEN = "SUA_CHAVE_AQUI"`,
    "claude",
  ],
  unix: [
    `export ANTHROPIC_BASE_URL="${NC_BASE_URL}"`,
    `export ANTHROPIC_AUTH_TOKEN="SUA_CHAVE_AQUI"`,
    "claude",
  ],
};
