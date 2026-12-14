import json,bisect,sys
I=json.load(open('rush/images.json')); T=[t for _,t in I]
def a(t):
    i=max(0,bisect.bisect_right(T,t)-1); return 'rush/images/'+I[i][0]+'.jpg'
if __name__=='__main__':
    for t in sys.argv[1:]: print(a(float(t)))
