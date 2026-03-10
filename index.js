"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
var fs = require("node:fs");
var axios_1 = require("axios");
var ibgeMunApi = axios_1.default.create({
    baseURL: "https://servicodados.ibge.gov.br/api/v1/localidades/municipios",
});
var edgeFuncApi = axios_1.default.create({
    baseURL: "https://mynxlubykylncinttggu.functions.supabase.co/ibge-submit",
    headers: {
        Authorization: "Bearer ".concat(process.env.ACCESS_TOKEN),
    },
});
function gettingInput() {
    var input = fs.readFileSync("input.csv", { encoding: "utf-8", flag: "r" });
    var inputJson = input
        .trim() // Remove espaços ou quebras de linha no inicio e fim
        .split("\r\n") // Separa nas quebras de linha
        .slice(1) // Remove cabeçalho
        .map(function (line) { return line.split(","); }) // Separa cada linha por virgula
        .map(function (_a) {
        var mun = _a[0], pop = _a[1];
        return {
            mun: mun,
            pop: Number(pop), // Converte população para number para fazer operações matemáticas
        };
    });
    return inputJson;
}
function matchWithIbgeData(input) {
    return __awaiter(this, void 0, void 0, function () {
        var outputMap, allMun, _i, input_1, item, foundMun_1, _a, allMun_1, ibgeMun, _b, input_2, item, mun, pop, editDist, notFound, _c, notFound_1, mun;
        return __generator(this, function (_d) {
            switch (_d.label) {
                case 0:
                    outputMap = new Map();
                    return [4 /*yield*/, ibgeMunApi.get("/?orderBy=nome").catch(function () { return ({ data: null }); })];
                case 1:
                    allMun = (_d.sent()).data;
                    if (allMun == null) {
                        // Caso dê erro na API
                        for (_i = 0, input_1 = input; _i < input_1.length; _i++) {
                            item = input_1[_i];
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
                    }
                    else {
                        foundMun_1 = [];
                        for (_a = 0, allMun_1 = allMun; _a < allMun_1.length; _a++) {
                            ibgeMun = allMun_1[_a];
                            for (_b = 0, input_2 = input; _b < input_2.length; _b++) {
                                item = input_2[_b];
                                mun = item.mun, pop = item.pop;
                                editDist = getEditDist(ibgeMun.nome
                                    .toLowerCase()
                                    .normalize("NFD")
                                    .replace(/[\u0300-\u036f]/g, ""), mun
                                    .toLowerCase() // Deixa tudo minusculo
                                    .normalize("NFD")
                                    .replace(/[\u0300-\u036f]/g, ""));
                                if (editDist <= 2) {
                                    if (outputMap.has(mun) && outputMap.get(mun).editDist < editDist) {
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
                                        editDist: editDist,
                                    });
                                    foundMun_1.push(item);
                                    break;
                                }
                            }
                        }
                        notFound = input.filter(function (mun) { return !foundMun_1.includes(mun); });
                        for (_c = 0, notFound_1 = notFound; _c < notFound_1.length; _c++) {
                            mun = notFound_1[_c];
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
                    return [2 /*return*/, Array.from(outputMap.values())];
            }
        });
    });
}
function genOutputFile(json) {
    // Cria o cabeçalho
    fs.writeFileSync("resultado.csv", "municipio_input,populacao_input,municipio_ibge,uf,regiao,id_ibge,status\r\n");
    // Escreve os resultados com flag append para não apagar o cabeçalho
    fs.writeFileSync("resultado.csv", json
        .map(function (o) {
        return "".concat(o.municipio_input, ",").concat(o.populacao_input, ",").concat(o.municipio_ibge, ",").concat(o.uf, ",").concat(o.regiao, ",").concat(o.id_ibge, ",").concat(o.status);
    })
        .join("\r\n"), { encoding: "utf-8", flag: "a" });
}
function statistics(json) {
    return __awaiter(this, void 0, void 0, function () {
        var okMunicipios, totalMunicipios, totalOk, totalNaoEncontrado, totalErroApi, popTotalOk, somatorioPorRegiao, mediasPorRegiao, i, _a, numDeMun, somatorio, statsJson;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    okMunicipios = json.filter(function (o) { return o.status == "OK"; });
                    totalMunicipios = json.length;
                    totalOk = okMunicipios.length;
                    totalNaoEncontrado = json.filter(function (o) { return o.status == "NAO_ENCONTRADO"; }).length;
                    totalErroApi = json.filter(function (o) { return o.status == "ERRO_API"; }).length;
                    popTotalOk = okMunicipios.reduce(function (acc, o) { return acc + o.populacao_input; }, 0);
                    somatorioPorRegiao = okMunicipios.reduce(
                    // Cada região recebe um somatório e uma contagem
                    function (acc, o) {
                        var _a, _b;
                        acc[o.regiao] = [((_a = acc[o.regiao]) === null || _a === void 0 ? void 0 : _a[0]) + 1 || 1, (((_b = acc[o.regiao]) === null || _b === void 0 ? void 0 : _b[1]) || 0) + o.populacao_input];
                        return acc;
                    }, {});
                    mediasPorRegiao = {};
                    for (i = 0; i < Object.keys(somatorioPorRegiao).length; i++) {
                        _a = somatorioPorRegiao[Object.keys(somatorioPorRegiao)[i]], numDeMun = _a[0], somatorio = _a[1];
                        mediasPorRegiao[Object.keys(somatorioPorRegiao)[i]] = somatorio / numDeMun;
                    }
                    statsJson = {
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
                    return [4 /*yield*/, edgeFuncApi.post("", statsJson).then(function (_a) {
                            var score = _a.data.score;
                            return console.log(score);
                        }, function (err) { return console.error(err); })];
                case 1:
                    // Envia as estatísticas para o a edge function
                    _b.sent();
                    return [2 /*return*/];
            }
        });
    });
}
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var input, output;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    input = gettingInput();
                    return [4 /*yield*/, matchWithIbgeData(input)];
                case 1:
                    output = _a.sent();
                    genOutputFile(output);
                    statistics(output);
                    return [2 /*return*/];
            }
        });
    });
}
main();
// Calcula a quantidade de passos necessários para uma string chegar à outra
function getEditDist(a, b) {
    if (a.length == 0)
        return b.length;
    if (b.length == 0)
        return a.length;
    var matrix = [];
    // increment along the first column of each row
    var i;
    for (i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    // increment each column in the first row
    var j;
    for (j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }
    // Fill in the rest of the matrix
    for (i = 1; i <= b.length; i++) {
        for (j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) == a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            }
            else {
                matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, // substitution
                Math.min(matrix[i][j - 1] + 1, // insertion
                matrix[i - 1][j] + 1)); // deletion
            }
        }
    }
    return matrix[b.length][a.length];
}
