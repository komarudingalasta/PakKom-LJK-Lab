// Coordinates in source pixels; ordered clockwise from top left.
export function validateQuad(p,w,h,{minArea=.2,maxArea=.98}={}){
 if(!Array.isArray(p)||p.length!==4||!(w>0&&h>0)||p.some(q=>!Array.isArray(q)||q.length!==2||q.some(v=>!Number.isFinite(v))||q[0]<0||q[1]<0||q[0]>=w||q[1]>=h))return false;
 let area=0;for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4];if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<=0)return false;area+=a[0]*b[1]-a[1]*b[0];if(Math.hypot(b[0]-a[0],b[1]-a[1])<Math.min(w,h)*.15)return false;}return area/2>=w*h*minArea&&area/2<=w*h*maxArea;
}
export function warpDocument(cv,src,p){if(!validateQuad(p,src.cols,src.rows))return null;const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);const w=Math.round(Math.max(dist(p[0],p[1]),dist(p[2],p[3]))),h=Math.round(Math.max(dist(p[1],p[2]),dist(p[3],p[0])));let a,b,m,out;try{a=cv.matFromArray(4,1,cv.CV_32FC2,p.flat());b=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,w-1,0,w-1,h-1,0,h-1]);m=cv.getPerspectiveTransform(a,b);out=new cv.Mat();cv.warpPerspective(src,out,m,new cv.Size(w,h),cv.INTER_LINEAR);return out;}catch(e){out?.delete();throw e;}finally{a?.delete();b?.delete();m?.delete();}}

export function warpRegion(cv, source, points, width, height, inverse = false) {
  let from, to, transform, output;
  try {
    from = cv.matFromArray(4, 1, cv.CV_32FC2, points.flat());
    to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width - 1, 0, width - 1, height - 1, 0, height - 1]);
    transform = inverse ? cv.getPerspectiveTransform(to, from) : cv.getPerspectiveTransform(from, to);
    if (inverse) return [...transform.data64F];
    output = new cv.Mat();
    cv.warpPerspective(source, output, transform, new cv.Size(width, height), cv.INTER_LINEAR);
    return output;
  } catch (error) {
    output?.delete();
    throw error;
  } finally {
    transform?.delete();
    to?.delete();
    from?.delete();
  }
}

export function projectPoint(matrix, [x, y]) {
  const z = matrix[6] * x + matrix[7] * y + matrix[8];
  return [(matrix[0] * x + matrix[1] * y + matrix[2]) / z,
    (matrix[3] * x + matrix[4] * y + matrix[5]) / z];
}
