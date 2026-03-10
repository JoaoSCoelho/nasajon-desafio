import "dotenv/config";
import * as fs from "node:fs";
import axios from "axios";

type OutputJson = {
  municipio_input: string;
  populacao_input: number;
  municipio_ibge: string | null;
  uf: string | null;
  regiao: string | null;
  id_ibge: string | null;
  status: "OK" | "NAO_ENCONTRADO" | "ERRO_API" | "AMBIGUO";
}[];

const ibgeMunApi = axios.create({
  baseURL: "https://servicodados.ibge.gov.br/api/v1/localidades/municipios",
});

const edgeFuncApi = axios.create({
  baseURL: "https://mynxlubykylncinttggu.functions.supabase.co/ibge-submit",
  headers: {
    Authorization: `Bearer ${process.env.ACCESS_TOKEN}`,
  },
});

function gettingInput(): {mun: string; pop: number}[] {
  const input = fs.readFileSync("input.csv", {encoding: "utf-8", flag: "r"});

  const inputJson = input
    .trim() // Remove espaços ou quebras de linha no inicio e fim
    .split("\r\n") // Separa nas quebras de linha
    .slice(1) // Remove cabeçalho
    .map((line) => line.split(",")) // Separa cada linha por virgula
    .map(([mun, pop]) => {
      return {
        mun,
        pop: Number(pop), // Converte população para number para fazer operações matemáticas
      };
    });

  return inputJson;
}

async function matchWithIbgeData(input: {mun: string; pop: number}[]): Promise<OutputJson> {
  const outputMap: Map<
    string,
    {
      municipio_input: string;
      populacao_input: number;
      municipio_ibge: string | null;
      uf: string | null;
      regiao: string | null;
      id_ibge: string | null;
      status: "OK" | "NAO_ENCONTRADO" | "ERRO_API" | "AMBIGUO";
      editDist: number;
    }
  > = new Map();

  const {data: allMun} = await ibgeMunApi.get("/?orderBy=nome").catch(() => ({data: null})); // Busca todos os municipios do IBGE
  if (allMun == null) {
    // Caso dê erro na API
    for (const item of input) {
      outputMap.set(item.mun, {
        municipio_input: item.mun,
        populacao_input: item.pop,
        municipio_ibge: null,
        uf: null,
        regiao: null,
        id_ibge: null,
        status: "ERRO_API",
        editDist: 0,
      });
    }
  } else {
    let foundMun = []; // Guarda os municipios que já tiveram match

    for (const ibgeMun of allMun) {
      for (const item of input) {
        const {mun, pop} = item;

        const editDist = getEditDist(
          ibgeMun.nome
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""),
          mun
            .toLowerCase() // Deixa tudo minusculo
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""), // Remove acentos
        );

        if (editDist <= 2) {
          if (outputMap.has(mun) && outputMap.get(mun)!.editDist < editDist) {
            // Verifica se o resultado anterior é melhor que o atual
            break;
          }

          outputMap.set(mun, {
            municipio_input: mun,
            populacao_input: pop,
            municipio_ibge: ibgeMun.nome,
            uf: ibgeMun.microrregiao.mesorregiao.UF.sigla,
            regiao: ibgeMun.microrregiao.mesorregiao.UF.regiao.nome,
            id_ibge: ibgeMun.id,
            status: "OK",
            editDist,
          });
          foundMun.push(item);
          break;
        }
      }
    }

    const notFound = input.filter((mun) => !foundMun.includes(mun)); // Busca os municipios que nao tiveram match

    for (const mun of notFound) {
      outputMap.set(mun.mun, {
        municipio_input: mun.mun,
        populacao_input: mun.pop,
        municipio_ibge: null,
        uf: null,
        regiao: null,
        id_ibge: null,
        status: "NAO_ENCONTRADO",
        editDist: 0,
      });
    }
  }

  return Array.from(outputMap.values());
}

function genOutputFile(json: OutputJson) {
  // Cria o cabeçalho
  fs.writeFileSync(
    "resultado.csv",
    "municipio_input,populacao_input,municipio_ibge,uf,regiao,id_ibge,status\r\n",
  );

  // Escreve os resultados com flag append para não apagar o cabeçalho
  fs.writeFileSync(
    "resultado.csv",
    json
      .map(
        (o) =>
          `${o.municipio_input},${o.populacao_input},${o.municipio_ibge},${o.uf},${o.regiao},${o.id_ibge},${o.status}`,
      )
      .join("\r\n"),
    {encoding: "utf-8", flag: "a"},
  );
}

async function statistics(json: OutputJson) {
  const okMunicipios = json.filter((o) => o.status == "OK"); // Filtra os municipios com status OK
  const totalMunicipios = json.length;
  const totalOk = okMunicipios.length;
  const totalNaoEncontrado = json.filter((o) => o.status == "NAO_ENCONTRADO").length;
  const totalErroApi = json.filter((o) => o.status == "ERRO_API").length;
  const popTotalOk = okMunicipios.reduce((acc, o) => acc + o.populacao_input, 0);
  const somatorioPorRegiao = okMunicipios.reduce(
    // Cada região recebe um somatório e uma contagem
    (acc, o) => {
      acc[o.regiao!] = [acc[o.regiao!]?.[0] + 1 || 1, (acc[o.regiao!]?.[1] || 0) + o.populacao_input];
      return acc;
    },
    {} as {[regiao: string]: [number, number]},
  );

  let mediasPorRegiao: {[regiao: string]: number} = {};

  for (let i = 0; i < Object.keys(somatorioPorRegiao).length; i++) {
    // A partir do somatório e contagem calculados anteriormente, calculamos a média
    const [numDeMun, somatorio] = somatorioPorRegiao[Object.keys(somatorioPorRegiao)[i]];
    mediasPorRegiao[Object.keys(somatorioPorRegiao)[i]] = somatorio / numDeMun;
  }

  const statsJson = {
    // Monta o json da edge function
    stats: {
      total_municipios: totalMunicipios,
      total_ok: totalOk,
      total_nao_encontrado: totalNaoEncontrado,
      total_erro_api: totalErroApi,
      pop_total_ok: popTotalOk,
      medias_por_regiao: mediasPorRegiao,
    },
  };

  // Envia as estatísticas para o a edge function
  await edgeFuncApi.post("", statsJson).then(
    ({data: {score}}) => console.log(score),
    (err) => console.error(err),
  );
}

async function main() {
  const input = gettingInput();

  const output = await matchWithIbgeData(input);

  genOutputFile(output);
  statistics(output);
}

main();

// Calcula a quantidade de passos necessários para uma string chegar à outra
function getEditDist(a: string, b: string) {
  if (a.length == 0) return b.length;
  if (b.length == 0) return a.length;

  let matrix = [];

  // increment along the first column of each row
  let i;
  for (i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  // increment each column in the first row
  let j;
  for (j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  // Fill in the rest of the matrix
  for (i = 1; i <= b.length; i++) {
    for (j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) == a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          Math.min(
            matrix[i][j - 1] + 1, // insertion
            matrix[i - 1][j] + 1,
          ),
        ); // deletion
      }
    }
  }

  return matrix[b.length][a.length];
}
