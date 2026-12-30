// O que o app sabe sobre cada alimento: como as pessoas o chamam, onde costuma ficar, quanto pesa e quanto custa mais ou menos.
// Uma linha por alimento, em colunas:
//   chave | nome | outros nomes | categoria | local | unidade comum | g por unidade | g por colher de sopa | embalagem vendida (g) | preço da embalagem (R$) | g por fatia
// Embalagem com "~" é vendida por peso: o custo é proporcional ao que falta. Preços: referência de outubro de 2026, corrigíveis no app.
const TABELA = `
frango_peito|Peito de frango|file de frango,file de peito de frango,peito,sassami,frango em cubos,frango em tiras,frango,frango grelhado|carnes|freezer|kg|200|15|~1000|22|
frango_desfiado|Frango desfiado|frango cozido desfiado,frango cozido|carnes|geladeira|g||10|~1000|35|
sobrecoxa|Sobrecoxa|sobrecoxa de frango,coxa e sobrecoxa,coxa,coxa de frango|carnes|freezer|kg|170||~1000|13.2|
asa|Asa de frango|coxinha da asa,asinha|carnes|freezer|kg|80||~1000|18|
carne_moida|Carne moída|patinho moido,acem moido,carne bovina moida,moida|carnes|freezer|kg||15|~1000|38|
alcatra|Alcatra|bife de alcatra,bife,miolo de alcatra,maminha|carnes|freezer|kg|120||~1000|50|
coxao_mole|Coxão mole|patinho,bife de patinho,bife de coxao mole|carnes|freezer|kg|120||~1000|45|
contrafile|Contrafilé|contra file,bife de contrafile|carnes|freezer|kg|220||~1000|60|
ancho|Bife ancho|ancho,entrecote|carnes|freezer|kg|400||~1000|85|
picanha|Picanha||carnes|freezer|kg|||~1000|80|
acem|Acém|musculo,paleta,carne de panela|carnes|freezer|kg|||~1000|36|
bisteca|Bisteca suína|bisteca,costeleta suina|carnes|freezer|kg|250||~1000|22|
costelinha|Costelinha suína|costelinha,costela suina,costelinha de porco|carnes|freezer|kg|||~1000|32|
lombo|Lombo suíno|lombo,lombo de porco,file mignon suino|carnes|freezer|kg|||~1000|28|
linguica|Linguiça toscana|linguica,linguica de frango,gomo de linguica|carnes|geladeira|kg|100||~1000|22|
calabresa|Linguiça calabresa|calabresa,calabresa fatiada|carnes|geladeira|pacote|200||400|15|5
salsicha|Salsicha||carnes|geladeira|pacote|50||500|8|
bacon|Bacon|bacon em cubos,panceta,pancetta|carnes|geladeira|pacote||10|250|16|15
carne_seca|Carne-seca|carne seca,charque,carne de sol|carnes|geladeira|pacote||12|400|32|
rosbife|Rosbife|rosbife fatiado|carnes|geladeira|g|||~1000|90|20
tilapia|Tilápia|file de tilapia,saint peter|carnes|freezer|g|175||~1000|50|
merluza|Merluza|pescada,file de merluza,peixe branco,file de peixe,peixe|carnes|freezer|g|150||~1000|38|
salmao|Salmão|posta de salmao|carnes|freezer|g|180||~1000|95|
bacalhau|Bacalhau dessalgado|bacalhau|carnes|freezer|g|||~1000|95|
camarao|Camarão|camarao limpo,camarao descascado|carnes|freezer|g|||~1000|75|
atum|Atum em lata|atum,sardinha,sardinha em lata|despensa|despensa|lata|170||170|8|
hamburguer|Hambúrguer congelado|hamburguer,hamburger|carnes|freezer|caixa|56||672|22|
ovo|Ovos|ovo,gema,clara|laticinios|geladeira|un|50||600|10|
presunto|Presunto|presunto fatiado,apresuntado,presunto cru|laticinios|geladeira|g||10|~1000|40|15
peito_peru|Peito de peru|blanquet|laticinios|geladeira|g|||~1000|60|15
mucarela|Muçarela|mussarela,mozarela,queijo mussarela,queijo mucarela|laticinios|geladeira|g||8|~1000|50|20
queijo_prato|Queijo prato|prato fatiado|laticinios|geladeira|g||8|~1000|52|20
cheddar|Queijo cheddar|cheddar,cheddar fatiado|laticinios|geladeira|pacote||8|150|12|20
parmesao|Parmesão|parmesao ralado,queijo parmesao,pecorino,queijo ralado|laticinios|geladeira|pacote||6|100|11|10
minas|Queijo minas|queijo minas padrao,minas padrao,queijo branco,queijo frescal|laticinios|geladeira|pacote||10|400|22|25
provolone|Provolone|queijo provolone|laticinios|geladeira|g||6|~1000|80|20
gorgonzola|Gorgonzola|queijo gorgonzola|laticinios|geladeira|g||10|~1000|85|
bufala|Muçarela de búfala|mucarela de bufala,mussarela de bufala,minibufala,bufala|laticinios|geladeira|pacote|||200|20|
queijo|Queijo|queijo em cubos|laticinios|geladeira|g||8|~1000|50|20
cream_cheese|Cream cheese|philadelphia|laticinios|geladeira|pote||20|150|9|
requeijao|Requeijão|requeijao cremoso,catupiry|laticinios|geladeira|pote||20|200|9|
manteiga|Manteiga||laticinios|geladeira|pote||14|200|13|
margarina|Margarina||laticinios|geladeira|pote||14|500|10|
leite|Leite|leite integral,leite desnatado,leite uht|laticinios|despensa|L||15|1000|5.5|
leite_condensado|Leite condensado||despensa|despensa|lata||20|395|7|
leite_coco|Leite de coco||despensa|despensa|garrafa||15|200|5|
leite_po|Leite em pó||despensa|despensa|pacote||8|400|18|
doce_leite|Doce de leite||despensa|geladeira|pote||20|400|13|
creme_leite|Creme de leite|creme azedo,caixinha de creme de leite|laticinios|despensa|caixa|200|15|200|4|
iogurte|Iogurte natural|iogurte|laticinios|geladeira|pote|170|15|170|4|
batata|Batata|batata inglesa,batatas|hortifruti|fruteira|kg|165||~1000|6.7|
batata_doce|Batata-doce|batata doce|hortifruti|fruteira|kg|200||~1000|6|
mandioca|Mandioca|aipim,macaxeira|hortifruti|geladeira|kg|300||~1000|7|
mandioquinha|Mandioquinha|batata baroa,batata salsa|hortifruti|geladeira|kg|120||~1000|14|
cebola|Cebola|cebola branca|hortifruti|fruteira|un|150|10|~1000|5|15
cebola_roxa|Cebola roxa||hortifruti|fruteira|un|150|10|~1000|7|15
alho|Alho|dente de alho,cabeca de alho,alho picado|hortifruti|fruteira|un|50|10|50|2|
tomate|Tomate|tomate italiano|hortifruti|fruteira|un|130||~1000|7|20
tomate_cereja|Tomate-cereja|tomate cereja,tomate grape|hortifruti|geladeira|bandeja|12||250|7|
cenoura|Cenoura||hortifruti|geladeira|un|120|8|~1000|5|
beterraba|Beterraba||hortifruti|geladeira|un|180||~1000|5|
brocolis|Brócolis|brocolis congelado,brocolis ninja|hortifruti|geladeira|un|300||300|7|
couve_flor|Couve-flor|couve flor|hortifruti|geladeira|un|500||500|8|
couve|Couve|couve manteiga|hortifruti|geladeira|maço|200||200|4|15
repolho|Repolho|repolho roxo,repolho branco|hortifruti|geladeira|un|800||800|6|
alface|Alface|folhas verdes,mix de folhas,rucula,salada de folhas|hortifruti|geladeira|un|250||250|4|10
espinafre|Espinafre||hortifruti|geladeira|maço|200||200|5|
pepino|Pepino|pepino japones|hortifruti|geladeira|un|180||~1000|7|
pimentao|Pimentão|pimentao vermelho,pimentao verde,pimentao amarelo|hortifruti|geladeira|un|160||~1000|11|
abacate|Abacate|avocado|hortifruti|fruteira|un|400||~1000|9|
limao|Limão|limao taiti,limao tahiti,suco de limao|hortifruti|geladeira|un|80|15|~1000|6|
limao_siciliano|Limão-siciliano|limao siciliano|hortifruti|geladeira|un|110|15|~1000|14|
laranja|Laranja|laranja pera|hortifruti|fruteira|un|180||~1000|4|
tangerina|Tangerina|mexerica,bergamota,ponkan|hortifruti|fruteira|un|150||~1000|5|
banana|Banana|banana prata,banana nanica|hortifruti|fruteira|un|100||~1000|5.3|
maca|Maçã|maca gala,pera|hortifruti|geladeira|un|150||~1000|10|
mamao|Mamão|papaia|hortifruti|fruteira|un|500||~1000|8|
manga|Manga||hortifruti|fruteira|un|400||~1000|7|
abacaxi|Abacaxi||hortifruti|fruteira|un|1300||1300|8|
uva|Uva||hortifruti|geladeira|bandeja|||500|9|
morango|Morango||hortifruti|geladeira|bandeja|15||250|9|
melancia|Melancia||hortifruti|geladeira|un|||~1000|3|
abobrinha|Abobrinha||hortifruti|geladeira|un|250||~1000|6|
chuchu|Chuchu||hortifruti|geladeira|un|250||~1000|5|
abobora|Abóbora|cabotia,moranga|hortifruti|geladeira|un|||~1000|5|
gengibre|Gengibre|gengibre|hortifruti|geladeira|un|50|6|50|2|
cebolinha|Cebolinha||hortifruti|geladeira|maço|50|4|50|3|
salsinha|Salsinha|salsa|hortifruti|geladeira|maço|50|4|50|3|
cheiro_verde|Cheiro-verde|cheiro verde|hortifruti|geladeira|maço|60|4|60|3|
coentro|Coentro||hortifruti|geladeira|maço|50|4|50|3|
manjericao|Manjericão|folha de manjericao|hortifruti|geladeira|maço|30|2|30|5|
alecrim|Alecrim|ramo de alecrim,alecrim seco,tomilho,salvia|hortifruti|despensa|maço|3|3|15|4|
arroz|Arroz|arroz branco,arroz cozido,arroz integral|despensa|despensa|kg||12|1000|6|
arroz_arboreo|Arroz arbóreo|arroz para risoto,arroz carnaroli|despensa|despensa|pacote||12|500|14|
feijao|Feijão|feijao carioca,feijao cozido,feijao vermelho,feijao preto|despensa|despensa|kg||12|1000|9|
feijao_branco|Feijão branco|grao de bico|despensa|despensa|lata||15|250|7|
lentilha|Lentilha||despensa|despensa|pacote||12|500|10|
espaguete|Espaguete|spaghetti,macarrao espaguete|despensa|despensa|pacote|||500|5|
penne|Penne|macarrao penne,rigatoni,macarrao parafuso,parafuso,macarrao curto,cotovelo,fusilli|despensa|despensa|pacote|||500|5|
talharim|Talharim|tagliatelle,fettuccine|despensa|despensa|pacote|||500|7|
macarrao|Macarrão|massa|despensa|despensa|pacote|||500|5|
lasanha|Massa de lasanha|folha de massa de lasanha,lasanha|despensa|despensa|pacote|20||200|8|
miojo|Macarrão instantâneo|miojo,lamen|despensa|despensa|pacote|||80|3|
farinha_trigo|Farinha de trigo|farinha,semolina,trigo|despensa|despensa|kg||7.5|1000|5|
farinha_mandioca|Farinha de mandioca|farinha de mandioca torrada,farofa pronta,farofa|despensa|despensa|pacote||9|500|7|
farinha_rosca|Farinha de rosca||despensa|despensa|pacote||8|500|7|
panko|Farinha panko|panko|despensa|despensa|pacote||4|200|12|
amido|Amido de milho|maisena,maizena,amido|despensa|despensa|caixa||8|200|6|
tapioca|Goma de tapioca|tapioca,goma|despensa|geladeira|pacote||15|500|7|
aveia|Aveia|aveia em flocos|despensa|despensa|pacote||8|170|5|
fuba|Fubá|farinha de milho|despensa|despensa|pacote||9|500|4|
fermento|Fermento em pó|fermento,fermento quimico|despensa|despensa|pote||12|100|4|
acucar|Açúcar|acucar refinado,acucar cristal|despensa|despensa|kg||12|1000|4.5|
acucar_mascavo|Açúcar mascavo|mascavo,acucar demerara|despensa|despensa|pacote||12|500|9|
mel|Mel||despensa|despensa|pote||20|250|18|
chocolate_po|Chocolate em pó|cacau,cacau em po,cacau 100%,achocolatado,nescau,toddy|despensa|despensa|pote||8|200|12|
chocolate|Chocolate amargo|barra de chocolate,chocolate meio amargo,chocolate em barra|despensa|despensa|un|90||90|9|
baunilha|Essência de baunilha|baunilha|despensa|despensa|garrafa||15|30|6|
canela|Canela|canela em po|despensa|despensa|pote||7|30|5|
extrato_tomate|Extrato de tomate|extrato|despensa|despensa|lata||16|130|4|
molho_tomate|Molho de tomate|passata,sache de molho de tomate|despensa|despensa|pacote||15|300|3|
tomate_pelado|Tomate pelado|lata de tomate pelado,tomate pelado em lata|despensa|despensa|lata|400||400|9|
tomate_seco|Tomate seco||despensa|geladeira|pote||15|150|16|
milho|Milho em lata|milho,milho verde|despensa|despensa|lata|170|12|170|4|
ervilha|Ervilha|ervilha em lata|despensa|despensa|lata|170|12|170|4|
mix_legumes|Mix de legumes|legumes congelados,selecao de legumes|hortifruti|freezer|pacote|||1000|15|
azeitona|Azeitona|azeitona preta,azeitona verde|despensa|geladeira|pote|4|10|150|9|
alcaparra|Alcaparras|alcaparra|despensa|geladeira|pote||9|60|12|
picles|Picles||despensa|geladeira|pote||12|200|14|
azeite|Azeite|azeite de oliva,azeite em spray|despensa|despensa|garrafa||13|500|38|
oleo|Óleo|oleo de soja,oleo de girassol,oleo de canola|despensa|despensa|garrafa||13|900|7|
vinagre|Vinagre|vinagre de vinho,vinagre balsamico,vinagre de maca|despensa|despensa|garrafa||15|750|4|
shoyu|Shoyu|molho shoyu,molho de soja|despensa|geladeira|garrafa||16|150|7|
mostarda|Mostarda|mostarda dijon,dijon|despensa|geladeira|pote||15|180|7|
ketchup|Ketchup|catchup|despensa|geladeira|garrafa||17|380|9|
maionese|Maionese||despensa|geladeira|pote||14|500|12|
molho_ingles|Molho inglês||despensa|geladeira|garrafa||15|150|6|
barbecue|Molho barbecue|barbecue|despensa|geladeira|garrafa||17|380|13|
caldo_legumes|Caldo de legumes|caldo em cubo,caldo,cubo de caldo|despensa|despensa|caixa|10||60|4|
caldo_galinha|Caldo de galinha|caldo de frango,caldo de carne|despensa|despensa|caixa|10||60|4|
vinho_branco|Vinho branco|vinho|outros|geladeira|garrafa||15|750|35|
sal|Sal|sal fino,sal de parrilla|despensa|despensa|pacote||18|1000|3|
sal_grosso|Sal grosso||despensa|despensa|pacote||18|1000|4|
pimenta|Pimenta-do-reino|pimenta do reino,pimenta preta,pimenta|despensa|despensa|pote||7|30|6|
pimenta_calabresa|Pimenta calabresa|chipotle,pimenta caiena,pimenta chipotle|despensa|despensa|pote||6|30|5|
paprica|Páprica|paprica doce,colorau|despensa|despensa|pote||7|40|6|
paprica_defumada|Páprica defumada||despensa|despensa|pote||7|40|7|
cominho|Cominho||despensa|despensa|pote||6|30|5|
oregano|Orégano||despensa|despensa|pote||3|15|4|
louro|Louro|folha de louro|despensa|despensa|pacote|0.2||5|3|
alho_po|Alho em pó||despensa|despensa|pote||8|40|6|
noz_moscada|Noz-moscada|noz moscada|despensa|despensa|un|5|7|5|4|
chimichurri|Chimichurri|chimichurri seco|despensa|despensa|pote||4|30|6|
gergelim|Gergelim||despensa|despensa|pacote||9|100|6|
amendoim|Amendoim|amendoim torrado|despensa|despensa|pacote||9|250|7|
castanha|Castanha de caju|castanha,nozes|despensa|despensa|pacote||9|100|14|
batata_palha|Batata palha||despensa|despensa|pacote||4|140|9|
rap10|Rap10|tortilha,mini tortilha,wrap,pao folha|despensa|despensa|pacote|33||330|10|
nachos|Nachos|doritos,tortilla chips|despensa|despensa|pacote|||150|12|
pao_forma|Pão de forma|pao de sanduiche,torrada,pao integral|despensa|despensa|pacote|25||450|9|25
pao_frances|Pão francês|paozinho,pao|despensa|despensa|un|50||~1000|16|
pao_hamburguer|Pão de hambúrguer|pao brioche,brioche,pao de batata|despensa|despensa|pacote|60||240|10|
pao_sirio|Pão sírio|pao arabe,pita|despensa|despensa|pacote|80||320|10|
pao_queijo|Pão de queijo||outros|freezer|pacote|25||1000|22|
bisnaguinha|Bisnaguinha|bisnaga|despensa|despensa|pacote|20||300|8|
biscoito_salgado|Biscoito salgado|cream cracker,bolacha de agua e sal,agua e sal|despensa|despensa|pacote|6||350|5|
biscoito_doce|Biscoito doce|bolacha maisena,biscoito maisena,biscoito recheado,bolacha recheada,wafer|despensa|despensa|pacote|6||350|5|
milho_pipoca|Milho de pipoca|pipoca|despensa|despensa|pacote||12|500|6|
cafe|Café|cafe em po,po de cafe|despensa|despensa|pacote||6|500|25|
achocolatado_caixa|Achocolatado de caixinha|toddynho|despensa|geladeira|un|||200|2.5|
barrinha|Barrinha de cereal||despensa|despensa|un|||22|1.8|
pacoca|Paçoca||despensa|despensa|un|||20|0.7|
suco|Suco|suco de laranja,suco de uva,refresco em po|outros|geladeira|L|||1000|9|
refrigerante|Refrigerante|coca cola,guarana|outros|geladeira|L|||2000|10|
cerveja|Cerveja||outros|geladeira|un|||350|4|
agua_mineral|Água com gás|agua mineral|outros|geladeira|garrafa|||500|3|
sorvete|Sorvete||outros|freezer|pote|||1500|25|
pizza_congelada|Pizza congelada||outros|freezer|un|||460|18|
batata_congelada|Batata congelada|batata frita congelada|outros|freezer|pacote|||1000|18|`;
export const CATEGORIAS = [['geladeira', 'Geladeira'], ['freezer', 'Freezer'], ['despensa', 'Despensa'], ['hortifruti', 'Hortifruti'], ['carnes', 'Carnes e proteínas'], ['laticinios', 'Laticínios'], ['outros', 'Outros']];
export const LOCAIS = [['geladeira', 'Geladeira'], ['freezer', 'Freezer'], ['despensa', 'Despensa'], ['fruteira', 'Fruteira']];
export const UNIDADES = ['un', 'g', 'kg', 'ml', 'L', 'pacote', 'caixa', 'lata', 'pote', 'garrafa', 'maço', 'bandeja', 'fatia'];
const num = (s) => (s === '' || s === undefined ? null : Number(s));
export const PRODUTOS = Object.fromEntries(TABELA.trim().split('\n').map((l) => {
  const [k, nome, outros, categoria, local, unidade, gUn, gColher, emb, preco, gFatia] = l.split('|');
  return [k, { k, nome, outros: outros ? outros.split(',') : [], categoria, local, unidade, gUn: num(gUn), gColher: num(gColher), porPeso: emb.startsWith('~'), emb: Number(emb.replace('~', '')), preco: Number(preco), gFatia: num(gFatia) }];
}));

// O que serve no lugar sem mudar o prato. Quem pede a chave da esquerda aceita os da direita.
const queijos = ['mucarela', 'queijo_prato', 'cheddar', 'minas', 'parmesao', 'provolone', 'queijo'];
const bifes = ['alcatra', 'coxao_mole', 'contrafile'];
export const ACEITA = {
  queijo: queijos, frango_desfiado: ['frango_peito'], macarrao: ['espaguete', 'penne', 'talharim'], espaguete: ['macarrao', 'talharim'], penne: ['macarrao'], talharim: ['macarrao', 'espaguete'],
  alcatra: bifes, coxao_mole: bifes, merluza: ['tilapia'], tilapia: ['merluza'], paprica: ['paprica_defumada'], paprica_defumada: ['paprica'], limao_siciliano: ['limao'], limao: ['limao_siciliano'],
  cheiro_verde: ['salsinha', 'cebolinha'], salsinha: ['cheiro_verde', 'cebolinha'], cebolinha: ['cheiro_verde', 'salsinha'], caldo_legumes: ['caldo_galinha'], caldo_galinha: ['caldo_legumes'],
  sal_grosso: ['sal'], cebola: ['cebola_roxa'], cebola_roxa: ['cebola'], milho: ['ervilha', 'mix_legumes'], ervilha: ['milho', 'mix_legumes'], margarina: ['manteiga'], mucarela: ['queijo', 'queijo_prato'], queijo_prato: ['queijo', 'mucarela', 'cheddar'],
};
