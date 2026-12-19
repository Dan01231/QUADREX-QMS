/* Дополняет OOXML: фактическое выравнивание числовых ячеек, а не неработающий cell.s. */
window.QXCenteredXlsx={
 write(book){const bytes=XLSX.write(book,{type:'array',bookType:'xlsx',compression:true});const archive=XLSX.CFB.read(Array.from(new Uint8Array(bytes)),{type:'array'}),decode=x=>new TextDecoder('utf-8').decode(new Uint8Array(x)),encode=x=>Array.from(new TextEncoder().encode(x));let index=-1;
 for(let i=0;i<archive.FullPaths.length;i++)if(archive.FullPaths[i].endsWith('/xl/styles.xml'))index=i;
 if(index<0)throw Error('Missing styles');const styles=archive.FileIndex[index];let xml=decode(styles.content);const match=xml.match(/<cellXfs\b[^>]*count="(\d+)"[^>]*>([\s\S]*?)<\/cellXfs>/);if(!match)throw Error('Invalid styles');const style=Number(match[1]);xml=xml.replace(match[0],`<cellXfs count="${style+1}">${match[2]}<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs>`);styles.content=encode(xml);styles.size=styles.content.length;
 for(let i=0;i<archive.FullPaths.length;i++)if(/\/xl\/worksheets\/sheet\d+\.xml$/.test(archive.FullPaths[i])){const f=archive.FileIndex[i];const text=decode(f.content).replace(/<c\b([^>]*)>([\s\S]*?)<\/c>/g,(full,attrs,inner)=>{const type=attrs.match(/\bt="([^"]+)"/),v=inner.match(/<v>([^<]+)<\/v>/);if((type&&type[1]!=='n')||!v||!Number.isFinite(Number(v[1])))return full;attrs=attrs.replace(/\s+s="[^"]*"/g,'');return `<c${attrs} s="${style}">${inner}</c>`;});f.content=encode(text);f.size=f.content.length;}
 return new Uint8Array(XLSX.CFB.write(archive,{type:'array',fileType:'zip',compression:true}));
 }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/io/centered-xlsx.js");
