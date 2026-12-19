/** CHROME_BIN позволяет проверить комплект в установленном браузере.
 * На Windows ANGLE использует D3D11, если QX_GPU=1. У headless CI остаётся SwiftShader. */
export function launchOptions(){
  const gpu=process.env.QX_GPU==='1';
  const args=gpu ? (process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:['--enable-gpu'])
    : ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'];
  return {executablePath:process.env.CHROME_BIN || undefined,headless:true,args};
}
