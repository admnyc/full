// Package the selected plan as a Word-compatible HTML import.
function lessonPlanWordPackage(html){
 const files={
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:altChunk r:id="planHtml"/><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="936" w:right="936" w:bottom="936" w:left="936"/></w:sectPr></w:body></w:document>',
  'word/_rels/document.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="planHtml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk" Target="lesson.html"/></Relationships>',
  'word/lesson.html':html
 };
 const encoder=new TextEncoder(),chunks=[],directory=[];let offset=0;
 const crc32=data=>{let crc=0xffffffff;for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
 const header=(length,fields)=>{const data=new Uint8Array(length),view=new DataView(data.buffer);for(const [position,value,size]of fields)size===2?view.setUint16(position,value,true):view.setUint32(position,value,true);return data;};
 for(const [path,content]of Object.entries(files)){
  const name=encoder.encode(path),data=encoder.encode(content),crc=crc32(data);
  const local=header(30,[[0,0x04034b50,4],[4,20,2],[6,0x800,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2]]);
  chunks.push(local,name,data);
  const central=header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[42,offset,4]]);
  directory.push(central,name);offset+=local.length+name.length+data.length;
 }
 const directorySize=directory.reduce((sum,part)=>sum+part.length,0),count=Object.keys(files).length;
 const end=header(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,directorySize,4],[16,offset,4]]);
 return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
