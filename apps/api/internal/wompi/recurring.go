package wompi

import (
 "bytes"
 "context"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "net/http"
 "net/url"
 "koko/api/internal/domain"
)

type Acceptance struct {Token string `json:"acceptance_token"`;Link string `json:"permalink"`}
type RenewalConfig struct {PublicKey string `json:"publicKey"`;BaseURL string `json:"baseUrl"`;Terms Acceptance `json:"terms"`;Privacy Acceptance `json:"privacy"`}
func(c *Client) request(ctx context.Context,method,path,key string,body any,result any)error{
 var reader io.Reader
 if body!=nil{encoded,err:=json.Marshal(body);if err!=nil{return err};reader=bytes.NewReader(encoded)}
 req,err:=http.NewRequestWithContext(ctx,method,c.BaseURL+path,reader);if err!=nil{return err};req.Header.Set("Authorization","Bearer "+key);req.Header.Set("Content-Type","application/json")
 resp,err:=c.HTTP.Do(req);if err!=nil{return errors.New("no se pudo confirmar la respuesta de Wompi")};defer resp.Body.Close()
 if resp.StatusCode<200||resp.StatusCode>=300{return fmt.Errorf("Wompi rechazó la operación (HTTP %d)",resp.StatusCode)}
 if err=json.NewDecoder(io.LimitReader(resp.Body,1<<20)).Decode(result);err!=nil{return errors.New("respuesta inválida de Wompi")};return nil
}
func(c *Client) RenewalConfig(ctx context.Context)(RenewalConfig,error){
 var response struct{Data struct{Terms Acceptance `json:"presigned_acceptance"`;Privacy Acceptance `json:"presigned_personal_data_auth"`} `json:"data"`}
 err:=c.request(ctx,http.MethodGet,"/merchants/"+url.PathEscape(c.PublicKey),c.PublicKey,nil,&response)
 if err!=nil{return RenewalConfig{},err}
 if response.Data.Terms.Token==""||response.Data.Privacy.Token==""{return RenewalConfig{},errors.New("Wompi no devolvió las autorizaciones requeridas")}
 // Do not expose the merchant profile: only public integration and acceptance fields.
 return RenewalConfig{PublicKey:c.PublicKey,BaseURL:c.BaseURL,Terms:response.Data.Terms,Privacy:response.Data.Privacy},nil
}
func(c *Client) CreateSource(ctx context.Context,kind,token,email,terms,privacy string)(int,error){
 if kind!="CARD"&&kind!="NEQUI"{return 0,errors.New("medio de pago no admitido para renovación")}
 if token==""||len(token)>500||terms==""||privacy==""{return 0,errors.New("faltan autorizaciones del medio de pago")}
 if kind=="NEQUI"{
  var state struct{Data struct{Status string `json:"status"`} `json:"data"`}
  if err:=c.request(ctx,http.MethodGet,"/tokens/nequi/"+url.PathEscape(token),c.PublicKey,nil,&state);err!=nil{return 0,err};if state.Data.Status!="APPROVED"{return 0,errors.New("aprueba la autorización en tu aplicación Nequi antes de continuar")}
 }
 var response struct{Data struct{ID int `json:"id"`;Status string `json:"status"`;Type string `json:"type"`} `json:"data"`}
 err:=c.request(ctx,http.MethodPost,"/payment_sources",c.PrivateKey,map[string]any{"type":kind,"token":token,"customer_email":email,"acceptance_token":terms,"accept_personal_auth":privacy},&response)
 if err!=nil{return 0,err};if response.Data.ID<=0||response.Data.Status!="AVAILABLE"||response.Data.Type!=kind{return 0,errors.New("el medio de pago aún no está disponible; completa su autorización en Wompi")};return response.Data.ID,nil
}
func(c *Client) ChargeRenewal(ctx context.Context,t domain.Transaction,email string,sourceID int,sourceType string)(domain.VerifiedPayment,error){
 body:=map[string]any{"reference":t.Reference,"amount_in_cents":t.AmountInCents,"currency":"COP","customer_email":email,"payment_source_id":sourceID,"recurrent":true,"signature":c.Sign(t.Reference,t.AmountInCents)}
 if sourceType=="CARD"{body["payment_method"]=map[string]any{"installments":1}}
 var response struct{Data domain.VerifiedPayment `json:"data"`}
 err:=c.request(ctx,http.MethodPost,"/transactions",c.PrivateKey,body,&response);if err!=nil{return domain.VerifiedPayment{},err}
 if response.Data.ID==""{return domain.VerifiedPayment{},errors.New("Wompi no devolvió el identificador del cargo")}
 // Re-read the canonical record, rather than trusting an incomplete create response.
 payment,err:=c.Transaction(ctx,response.Data.ID)
 if err!=nil{return domain.VerifiedPayment{ID:response.Data.ID},err};return payment,nil
}
