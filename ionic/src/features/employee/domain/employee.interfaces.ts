import { Observable } from 'rxjs';
import { Employee } from './employee.models';

export interface IEmployeeService {
  addEmployee(employee: Partial<Employee>): Observable<Employee>;
  getEmployees(): Observable<Employee[]>;
  updateEmployee(id: string, employee: Partial<Employee>): Observable<Employee>;
  deleteEmployee(id: string): Observable<boolean>;
}
